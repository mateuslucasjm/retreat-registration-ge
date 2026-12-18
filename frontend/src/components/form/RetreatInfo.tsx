import styles from "./RetreatInfo.module.css";

export const RetreatInfo = () => {
  return (
    <div className={styles.infoSection}>
      <p>
        <strong style={{ color: "#22669A", fontWeight: "bold" }}>
          VALOR DO RETIRO:
        </strong>
        <br />
        0 a 5 anos – Gratuito
        <br />
        6 a 12 anos – R$ 90,00 (PIX ou boleto) | R$ 95,00 (cartão)
        <br />
        13 anos ou mais – R$ 180,00 (PIX ou boleto) | R$ 190,00 (cartão)
        <br />
        <br />
        <strong style={{ color: "#22669A", fontWeight: "bold" }}>
          FORMA DE PAGAMENTO:
        </strong>
        <br />
        PIX, boleto ou cartão de crédito (em até 3x)
        <br />
        <br />
        <strong style={{ color: "#22669A", fontWeight: "bold" }}>
          DATAS DO RETIRO:
        </strong>
        <br />
        Sábado – 06/02/2027
        <br />
        Domingo – 07/02/2027
        <br />
        Segunda – 08/02/2027
        <br />
        <br />
        <strong style={{ color: "#22669A", fontWeight: "bold" }}>LOCAL:</strong>
        <br />
        Sítio Trindade
        <br />
        <br />
        <br />
      </p>
    </div>
  );
};
