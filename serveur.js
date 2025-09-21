import express from "express";
import fetch from "node-fetch";
import cors from "cors";

const app = express();
app.use(express.json());

// ✅ Autoriser toutes les origines (CORS)
app.use(cors());

// Route racine pour vérifier que le serveur fonctionne
app.get("/", (req, res) => {
  res.json({ 
    message: "Backend ClassePro is running!",
    version: "1.0.0",
    endpoints: {
      createPayment: "POST /create-payment",
      verifyPayment: "POST /verify-payment",
      webhook: "POST /webhook/paystack"
    }
  });
});

// 1. Initialiser un paiement
app.post("/create-payment", async (req, res) => {
  const { email, amount } = req.body;

  // Validation des paramètres
  if (!email || !amount) {
    return res.status(400).json({ error: "Email et montant sont requis" });
  }

  try {
    const response = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        "Authorization": "Bearer sk_test_8f5a4fa740888516c795556099ff1dc0042e27b8",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        email,
        amount: amount * 100, // montant en Kobo
        currency: "XOF"
      })
    });

    const data = await response.json();
    
    if (!data.status) {
      return res.status(500).json({ error: "Erreur Paystack: " + data.message });
    }
    
    res.json(data.data);
  } catch (error) {
    console.error("Erreur create-payment:", error);
    res.status(500).json({ error: "Erreur lors de l'initialisation du paiement" });
  }
});

// 2. Vérifier un paiement manuellement
app.post("/verify-payment", async (req, res) => {
  const { reference } = req.body;

  if (!reference) {
    return res.status(400).json({ error: "La référence est requise" });
  }

  try {
    const response = await fetch(`https://api.paystack.co/transaction/verify/${reference}`, {
      headers: {
        "Authorization": "Bearer sk_test_8f5a4fa740888516c795556099ff1dc0042e27b8"
      }
    });

    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error("Erreur verify-payment:", error);
    res.status(500).json({ error: "Erreur lors de la vérification du paiement" });
  }
});

// 3. Webhook automatique Paystack
app.post("/webhook/paystack", express.raw({ type: 'application/json' }), (req, res) => {
  // Vérifier que la requête vient de Paystack
  const secret = process.env.PAYSTACK_SECRET || "sk_test_8f5a4fa740888516c795556099ff1dc0042e27b8";
  const crypto = require('crypto');
  const hash = crypto.createHmac('sha512', secret).update(req.body).digest('hex');
  
  if (hash === req.headers['x-paystack-signature']) {
    const event = JSON.parse(req.body);
    console.log("📩 Webhook reçu :", event);

    if (event.event === "charge.success") {
      console.log("✅ Paiement réussi :", event.data);
      // Ici tu pourrais enregistrer dans ta base de données
    }
  }

  res.sendStatus(200); // Paystack exige un statut 200
});

// Gestion des routes non trouvées
app.use((req, res) => {
  res.status(404).json({ error: "Route non trouvée" });
});

// Gestion des erreurs globales
app.use((err, req, res, next) => {
  console.error("Erreur serveur:", err);
  res.status(500).json({ error: "Erreur interne du serveur" });
});

// Lancer le serveur
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Backend Paystack prêt sur le port ${PORT}`));

export default app;