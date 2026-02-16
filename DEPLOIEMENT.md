# 🚀 Guide de Déploiement — Boutique Gold & Lux

## ✅ Option recommandée : Railway (GRATUIT)

### Étape 1 — Créer un compte GitHub
1. Allez sur https://github.com
2. Cliquez "Sign up" et créez un compte gratuit

### Étape 2 — Créer un dépôt GitHub
1. Connectez-vous sur GitHub
2. Cliquez le "+" en haut à droite → "New repository"
3. Nom : `boutique-gold-lux`
4. Laissez tout par défaut → cliquez "Create repository"

### Étape 3 — Uploader votre projet sur GitHub
Sur la page de votre dépôt vide, cliquez "uploading an existing file"
puis glissez-déposez TOUS les fichiers de votre dossier `mon-projet/`
(sauf node_modules s'il existe)
→ Cliquez "Commit changes"

### Étape 4 — Déployer sur Railway
1. Allez sur https://railway.app
2. Cliquez "Start a New Project"
3. Choisissez "Deploy from GitHub repo"
4. Connectez votre compte GitHub si demandé
5. Sélectionnez votre dépôt `boutique-gold-lux`
6. Railway détecte automatiquement Node.js et lance `npm start`
7. Attendez 1-2 minutes → votre boutique est en ligne !

### Étape 5 — Obtenir votre URL publique
1. Dans Railway, cliquez sur votre projet
2. Allez dans "Settings" → "Networking" → "Generate Domain"
3. Vous obtenez une URL du type : `boutique-gold-lux.up.railway.app`

---

## ⚠️ Important après déploiement

### Persistance des données
Railway utilise un système de fichiers **temporaire**.
Vos commandes et produits seront perdus au redémarrage.

**Solution :** Exportez régulièrement vos données depuis l'admin
ou contactez-moi pour ajouter une vraie base de données.

---

## 🔄 Option alternative : Render (aussi GRATUIT)
1. https://render.com → "New Web Service"
2. Connectez GitHub → sélectionnez votre repo
3. Build Command : `npm install`
4. Start Command : `node server.js`
5. → Deploy !

---

## 💡 Votre code admin actuel
Le code est dans `data/settings.json` → champ "adminCode"
