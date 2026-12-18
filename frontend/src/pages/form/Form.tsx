import {
  AutocompleteInput,
  CustomButton,
  FormHeader,
  InputField,
  LoadingOverlay,
  NumberSelectField,
  RetreatInfo,
  SelectField,
  SnackbarMessage,
} from "@/components/form";

import {
  asaas,
  emailService,
  getAllMunicipios,
  getServerTime,
} from "@/services";

import { useFormContext } from "@/contexts/FormContext";
import { useGoogleSheets } from "@/hooks/useGoogleSheets";
import {
  formatCPF,
  formatPhone,
  getValorPorIdade,
  isIsentoPorIdade,
  parseAge,
} from "@/utils/formUtils";
import { type FormEvent, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import styles from "./Form.module.css";

function Form() {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverDate, setServerDate] = useState<Date | null>(null);
  const { sendData } = useGoogleSheets();
  const { form, setForm } = useFormContext();

  const sexOptions = ["Masculino", "Feminino"];
  const maritalStatusOptions = ["Solteiro", "Casado"];
  const isPonteNova = form.city === "Ponte Nova - MG";

  const lodgingOptions = isPonteNova
    ? ["Barraca", "Casa própria"]
    : ["Barraca", "Casa própria", "Alojamento"];
  const billingTypeOptions = ["UNDEFINED", "BOLETO", "CREDIT_CARD", "PIX"];

  const [municipios, setMunicipios] = useState<
    { id: number; nome: string; estado: string; label: string }[]
  >([]);

  useEffect(() => {
    async function fetchMunicipios() {
      const data = await getAllMunicipios();
      setMunicipios(data);
    }
    fetchMunicipios();
  }, []);

  useEffect(() => {
    if (form.city === "Ponte Nova" && form.lodging === "Alojamento") {
      setForm({ lodging: undefined });
    }
  }, [form.city, form.lodging, setForm]);

  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState("");
  const [snackbarSeverity, setSnackbarSeverity] = useState<"info" | "error">(
    "info",
  );

  useEffect(() => {
    async function fetchServerTime() {
      const date = await getServerTime();
      setServerDate(date);
    }
    fetchServerTime();
  }, []);

  const valorAtual = getValorPorIdade(form.age, form.billingType);
  const isIsento = isIsentoPorIdade(form.age);
  const dueDate =
    serverDate?.toISOString().split("T")[0] ||
    new Date().toISOString().split("T")[0];

  const maxInstallments = 3;
  const installmentCountOptions = Array.from(
    { length: maxInstallments },
    (_, i) => i + 1,
  );

  const handleChange = (name: string, value: string | number | null) => {
    if (name === "billingType" && value !== "CREDIT_CARD") {
      setForm({ billingType: String(value ?? ""), installmentCount: null });
      return;
    }

    if (name === "age" && isIsentoPorIdade(String(value ?? ""))) {
      setForm({
        age: String(value ?? ""),
        billingType: "",
        installmentCount: null,
      });
      return;
    }

    setForm({ [name]: value });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!serverDate || isSubmitting) return;
    setIsSubmitting(true);

    try {
      if (!form.name || !form.cpf || !form.email) {
        setSnackbarMessage("Preencha nome, CPF e e-mail corretamente.");
        setSnackbarSeverity("error");
        setSnackbarOpen(true);
        return;
      }

      const idade = parseAge(form.age);
      if (idade === null || valorAtual === null) {
        setSnackbarMessage("Informe uma idade válida.");
        setSnackbarSeverity("error");
        setSnackbarOpen(true);
        return;
      }

      const cidadeValida = municipios.some((m) => m.label === form.city);

      if (!cidadeValida) {
        setSnackbarMessage("Selecione uma cidade válida da lista.");
        setSnackbarSeverity("error");
        setSnackbarOpen(true);
        return;
      }

      if (isIsento) {
        const payload = {
          resumo: {
            ...form,
            customer: "",
            paymentId: "",
            invoiceUrl: "",
            status: "ISENTO",
            valor: 0,
            billingType: "ISENTO",
          },
          pagamentos: [],
        };

        await sendData(payload);

        setForm({
          ...form,
          customer: "",
          paymentId: "",
          invoiceUrl: "",
          status: "ISENTO",
        });

        setSnackbarMessage("Inscrição gratuita enviada com sucesso!");
        setSnackbarSeverity("info");
        setSnackbarOpen(true);
        navigate("/confirmacao");
        return;
      }

      if (!form.billingType) {
        setSnackbarMessage("Selecione a forma de pagamento.");
        setSnackbarSeverity("error");
        setSnackbarOpen(true);
        return;
      }

      if (form.billingType === "CREDIT_CARD" && !form.installmentCount) {
        setSnackbarMessage("Selecione o número de parcelas.");
        setSnackbarSeverity("error");
        setSnackbarOpen(true);
        return;
      }

      // 1. Criar cliente
      const customerResponse = await asaas.createClient(
        form.name,
        form.cpf,
        form.email,
        form.notificationDisabled,
        form.groupName,
      );

      const customer = customerResponse.id;

      const installmentCount =
        form.billingType === "CREDIT_CARD" ? form.installmentCount : null;

      // 2. Criar pagamento
      const lastPayment = await asaas.createPayment(
        customer,
        form.billingType,
        dueDate,
        installmentCount,
        valorAtual,
      );

      if (!lastPayment || !lastPayment.invoiceUrl) {
        throw new Error("Não foi possível gerar a cobrança.");
      }

      // 3. Enviar e-mail
      await emailService.sendInvoiceEmail(
        form.name,
        form.email,
        lastPayment.invoiceUrl,
      );

      // 4. Buscar TODOS os pagamentos do cliente
      const allPayments = await asaas.listPayments(customer);

      // 5. Montar payload COMPLETO (resumo + pagamentos)
      const payload = {
        resumo: {
          ...form,
          customer,
          paymentId: lastPayment.id,
          invoiceUrl: lastPayment.invoiceUrl,
          status: lastPayment.status,
          valor: valorAtual,
        },

        pagamentos: allPayments.map((p: any) => ({
          customer,
          paymentId: p.id,
          name: form.name,
          lastName: form.lastName,
          description: p.description,
          invoiceUrl: p.invoiceUrl,
          status: p.status,
          valor: p.value ?? valorAtual,
          billingType: p.billingType,
          dueDate: p.dueDate,
        })),
      };

      // 6. Enviar para o Google Sheets
      await sendData(payload);

      // 7. Atualizar contexto
      setForm({
        ...form,
        customer,
        paymentId: lastPayment.id,
        invoiceUrl: lastPayment.invoiceUrl,
        status: lastPayment.status,
      });

      setSnackbarMessage("Formulário enviado com sucesso!");
      setSnackbarSeverity("info");
      setSnackbarOpen(true);

      // 8. Redirecionar para pagamento
      window.location.href = lastPayment.invoiceUrl;
    } catch (err: any) {
      console.error("Erro no envio:", err.response?.data || err);
      const asaasError = err.response?.data?.errors?.[0]?.description;
      setSnackbarMessage(
        asaasError ||
          err.response?.data?.message ||
          err.response?.data?.error ||
          err.message ||
          "Erro ao enviar formulário",
      );
      setSnackbarSeverity("error");
      setSnackbarOpen(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.container}>
      <LoadingOverlay isOpen={isSubmitting} />

      <div className={styles.formWrapper}>
        {/* COLUNA ESQUERDA */}
        <div className={styles.leftColumn}>
          <FormHeader
            imageSrc="/retiroverao.jpeg"
            title="Retiro de verão"
            subtitle={
              <>
                <div>
                  <span style={{ color: "#22669A", fontWeight: "bold" }}>
                    Data:{" "}
                  </span>
                  06/02/2027 a 08/02/2027
                </div>
                <div>
                  <span style={{ color: "#22669A", fontWeight: "bold" }}>
                    Local:{" "}
                  </span>
                  Sítio Trindade
                </div>
                <div>
                  <span style={{ color: "#22669A", fontWeight: "bold" }}>
                    Valores (PIX/Boleto):{" "}
                  </span>
                  0 a 5 anos: Gratuito | 6 a 12 anos: R$ 90,00 | 13+ anos: R$
                  180,00
                </div>
                <div>
                  <span style={{ color: "#22669A", fontWeight: "bold" }}>
                    Valores (Cartão até 3x):{" "}
                  </span>
                  6 a 12 anos: R$ 95,00 | 13+ anos: R$ 190,00
                </div>
                {valorAtual !== null && (
                  <div>
                    <span style={{ color: "#22669A", fontWeight: "bold" }}>
                      Valor da inscrição:
                    </span>{" "}
                    {valorAtual === 0
                      ? "Gratuito (0 a 5 anos)"
                      : form.billingType === "CREDIT_CARD" &&
                          form.installmentCount
                        ? `R$ ${valorAtual},00 (${form.installmentCount}x no cartão)`
                        : `R$ ${valorAtual},00`}
                  </div>
                )}
              </>
            }
          />
          <RetreatInfo />
        </div>

        {/* COLUNA DIREITA */}
        <form onSubmit={handleSubmit} className={styles.form}>
          <h2
            style={{
              textAlign: "center",
              marginBottom: "30px",
              color: "#22669A",
              fontWeight: "bold",
            }}
          >
            Formulário de Inscrição
          </h2>
          <InputField
            label="Nome"
            name="name"
            value={form.name}
            onChange={handleChange}
          />

          <InputField
            label="Sobrenome"
            name="lastName"
            value={form.lastName}
            onChange={handleChange}
          />

          <InputField
            label="E-mail"
            name="email"
            value={form.email}
            onChange={handleChange}
          />

          <InputField
            label="CPF"
            name="cpf"
            value={form.cpf}
            onChange={(name, value) =>
              typeof value === "string"
                ? handleChange(name, formatCPF(value))
                : handleChange(name, value)
            }
            type="tel"
            inputMode="numeric"
          />

          <SelectField
            label="Sexo"
            name="sex"
            value={form.sex}
            options={sexOptions}
            onChange={handleChange}
          />

          <SelectField
            label="Estado Civil"
            name="maritalStatus"
            value={form.maritalStatus}
            options={maritalStatusOptions}
            onChange={handleChange}
          />

          <AutocompleteInput
            label="Cidade"
            name="city"
            value={form.city || ""}
            onChange={(name, val) => handleChange(name, val)}
            options={municipios}
          />

          <InputField
            label="Idade"
            name="age"
            type="number"
            value={form.age}
            onChange={handleChange}
            maxLength={2}
          />

          <InputField
            label="Telefone"
            name="phone"
            value={form.phone}
            onChange={(name, value) =>
              typeof value === "string"
                ? handleChange(name, formatPhone(value))
                : handleChange(name, value)
            }
            type="tel"
            inputMode="numeric"
            maxLength={15}
          />

          <SelectField
            label="Alojamento"
            name="lodging"
            value={form.lodging}
            options={lodgingOptions}
            onChange={handleChange}
          />

          {isIsento ? (
            <p
              style={{
                color: "#22669A",
                fontWeight: 500,
                fontSize: "0.95rem",
                margin: "8px 0",
              }}
            >
              Inscrição gratuita para crianças de 0 a 5 anos (não é necessário
              selecionar forma de pagamento).
            </p>
          ) : (
            <SelectField
              label="Forma de Pagamento"
              name="billingType"
              value={form.billingType}
              options={billingTypeOptions}
              onChange={handleChange}
            />
          )}

          {!isIsento && form.billingType === "CREDIT_CARD" && (
            <NumberSelectField
              label={`Número de Parcelas (até ${maxInstallments}x)`}
              name="installmentCount"
              value={form.installmentCount}
              options={installmentCountOptions}
              onChange={handleChange}
            />
          )}

          <div className={styles.actions}>
            <CustomButton type="submit" isSubmitting={isSubmitting} fullWidth>
              Enviar
            </CustomButton>
          </div>
        </form>

        <SnackbarMessage
          open={snackbarOpen}
          message={snackbarMessage}
          severity={snackbarSeverity}
          onClose={() => setSnackbarOpen(false)}
        />
      </div>
    </div>
  );
}

export default Form;
