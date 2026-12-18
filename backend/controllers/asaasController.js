const axios = require("axios");
const dotenv = require("dotenv");
dotenv.config();

const ASAAS_API = process.env.ASAAS_API
const ASAAS_KEY = process.env.API_KEY_SAAS;

function handleAsaasError(res, action, err) {
  console.error(`Erro ao ${action} no Asaas:`, err.response?.data || err.message);
  return res
    .status(err.response?.status || 500)
    .json(err.response?.data || err.message);
}

class AsaasController {
  static async createClient(req, res) {
    try {
      const response = await axios.post(`${ASAAS_API}/customers`, req.body, {
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "Igreja de Cristo em Ponte Nova",
          access_token: ASAAS_KEY,
        },
      });
      res.json(response.data);
    } catch (err) {
      handleAsaasError(res, "criar cliente", err);
    }
  }

  static async createPayment(req, res) {
    try {
      const response = await axios.post(`${ASAAS_API}/payments`, req.body, {
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "Igreja de Cristo em Ponte Nova",
          access_token: ASAAS_KEY,
        },
      });
      res.json(response.data);
    } catch (err) {
      handleAsaasError(res, "criar cobrança", err);
    }
  }

  static async listPayments(req, res) {
    const { customerId } = req.params;
    try {
      const response = await axios.get(`${ASAAS_API}/payments`, {
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "Igreja de Cristo em Ponte Nova",
          access_token: ASAAS_KEY,
        },
        params: { customer: customerId },
      });
      res.json(response.data.data);
    } catch (err) {
      handleAsaasError(res, "listar cobranças", err);
    }
  }
}

module.exports = AsaasController;
