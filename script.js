(function () {
  "use strict";

  const page = document.body.dataset.page;

  const PAGES = [
    { id: "accueil",    nom: "Accueil",    url: "index.html" },
    { id: "photos",     nom: "Photos",     url: "photos.html", sousMenu: true },
    { id: "biographie", nom: "Biographie", url: "biographie.html" },
    { id: "contact",    nom: "Contact",    url: "contact.html" }
  ];

  let DATA = {
    site: { nom: "Prénom Nom", accroche: "Photographie", formulaireUrl: "" },
    dossiers: [],
    photos: [],
    biographie: {}
  };

  const esc = (s) => String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nomDossier = (id) => (DATA.dossiers.find((d) => d.id === id) || { nom: id }).nom;
  const formatDate = (d) => {
    if (!d) return "";
    const dt = new Date(d);
    return isNaN(dt) ? d : dt.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  };

  /* ---------- Visuel de remplacement tant que la vraie photo n'existe pas ---------- */
  function placeholder(i) {
    const teintes = [["#17233d", "#2b3a5c"], ["#101a2e", "#34445f"], ["#1b2538", "#3b4a66"], ["#0f1b33", "#27406b"]];
    const [a, b] = teintes[i % teintes.length];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="800" height="600" fill="url(#g)"/><circle cx="400" cy="300" r="46" fill="none" stroke="#9aa5b8" stroke-width="3" opacity=".6"/><circle cx="400" cy="300" r="18" fill="#9aa5b8" opacity=".6"/></svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }
  function gererImagesManquantes(conteneur) {
    conteneur.querySelectorAll("img").forEach((img, i) => {
      img.addEventListener("error", function () { this.onerror = null; this.src = placeholder(i); }, { once: true });
    });
  }

  /* ---------- En-tête et pied de page ---------- */
  function genererSousMenuDossiers() {
    return ['<li><a href="photos.html">Toutes les photos</a></li>']
      .concat(DATA.dossiers.map((d) => `<li><a href="photos.html?dossier=${esc(d.id)}">${esc(d.nom)}</a></li>`))
      .join("");
  }

  function construireEntete() {
    const items = PAGES.map((p) => {
      const actif = p.id === page ? "actif" : "";
      if (!p.sousMenu) return `<li><a class="${actif}" href="${p.url}">${p.nom}</a></li>`;
      return `<li class="a-sous-menu"><a class="${actif}" href="${p.url}" aria-haspopup="true">${p.nom} ▾</a><ul class="sous-menu" id="liste-dossiers">${genererSousMenuDossiers()}</ul></li>`;
    }).join("");

    const header = document.getElementById("header");
    header.innerHTML = `<nav class="nav" aria-label="Navigation principale">
      <a class="logo" id="site-logo" href="index.html">${esc(DATA.site.nom)}</a>
      <button class="burger" aria-label="Ouvrir le menu" aria-expanded="false">☰</button>
      <ul class="menu">${items}</ul>
    </nav>`;

    const menu = header.querySelector(".menu");
    const burger = header.querySelector(".burger");
    burger.addEventListener("click", () => {
      const ouvert = menu.classList.toggle("ouvert");
      burger.setAttribute("aria-expanded", ouvert);
    });
    const sousMenuLien = header.querySelector(".a-sous-menu > a");
    if (sousMenuLien) {
      sousMenuLien.addEventListener("click", function (e) {
        const li = this.parentElement;
        if (window.matchMedia("(max-width: 760px)").matches && !li.classList.contains("ouvert")) {
          e.preventDefault();
          li.classList.add("ouvert");
        }
      });
    }
  }

  function construirePied() {
    document.getElementById("footer").textContent = `© ${new Date().getFullYear()} ${DATA.site.nom} — Tous droits réservés`;
  }

  /* ---------- Grille + apparition cascade + lightbox ---------- */
  let listeCourante = [];
  let indexCourant = 0;
  let lightbox;

  function carte(photo, i) {
    return `<figure class="carte" data-index="${i}" tabindex="0">
      <img src="${esc(photo.fichier)}" alt="${esc(photo.titre)}" loading="lazy">
      <figcaption class="legende">${esc(photo.titre)}<small>${esc(nomDossier(photo.dossier))} · ${formatDate(photo.date)}</small></figcaption>
    </figure>`;
  }

  function afficherGrille(conteneur, photos) {
    listeCourante = photos;
    conteneur.innerHTML = photos.length ? photos.map(carte).join("") : "<p class='sous-titre'>Aucune photo dans ce dossier pour l'instant.</p>";
    gererImagesManquantes(conteneur);

    const cartes = conteneur.querySelectorAll(".carte");
    cartes.forEach((c, idx) => {
      const ouvrir = () => ouvrirLightbox(Number(c.dataset.index));
      c.addEventListener("click", ouvrir);
      c.addEventListener("keydown", (e) => { if (e.key === "Enter") ouvrir(); });

      // Apparition fluide en cascade
      setTimeout(() => {
        c.classList.add("visible");
      }, 60 * idx);
    });
  }

  function creerLightbox() {
    lightbox = document.createElement("div");
    lightbox.className = "lightbox";
    lightbox.innerHTML = `
      <button class="lightbox-nav lightbox-prev" aria-label="Photo précédente">‹</button>
      <img alt="">
      <button class="lightbox-nav lightbox-next" aria-label="Photo suivante">›</button>
      <p></p>
    `;
    document.body.appendChild(lightbox);

    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) lightbox.classList.remove("ouverte");
    });
    lightbox.querySelector(".lightbox-prev").addEventListener("click", (e) => {
      e.stopPropagation();
      montrer(indexCourant - 1);
    });
    lightbox.querySelector(".lightbox-next").addEventListener("click", (e) => {
      e.stopPropagation();
      montrer(indexCourant + 1);
    });

    document.addEventListener("keydown", (e) => {
      if (!lightbox.classList.contains("ouverte")) return;
      if (e.key === "Escape") lightbox.classList.remove("ouverte");
      if (e.key === "ArrowRight") montrer(indexCourant + 1);
      if (e.key === "ArrowLeft") montrer(indexCourant - 1);
    });
  }

  function montrer(i) {
    if (!listeCourante.length) return;
    indexCourant = (i + listeCourante.length) % listeCourante.length;
    const p = listeCourante[indexCourant];
    const img = lightbox.querySelector("img");
    img.style.opacity = "0";
    img.style.transform = "scale(0.96)";

    setTimeout(() => {
      img.onerror = function () { this.onerror = null; this.src = placeholder(indexCourant); };
      img.src = p.fichier;
      img.alt = p.titre;
      lightbox.querySelector("p").textContent = `${p.titre} — ${nomDossier(p.dossier)}`;
      img.style.opacity = "1";
      img.style.transform = "scale(1)";
    }, 120);
  }

  function ouvrirLightbox(i) {
    montrer(i);
    lightbox.classList.add("ouverte");
  }

  const parDateDecroissante = (a, b) => new Date(b.date) - new Date(a.date);

  /* ---------- Pages ---------- */
  function pageAccueil() {
    afficherGrille(document.getElementById("dernieres"), [...DATA.photos].sort(parDateDecroissante).slice(0, 6));
  }

  function pagePhotos() {
    const choix = new URLSearchParams(location.search).get("dossier");
    const dossier = DATA.dossiers.find((d) => d.id === choix);
    document.getElementById("titre-galerie").textContent = dossier ? dossier.nom : "Toutes les photos";
    document.getElementById("filtres").innerHTML =
      `<a href="photos.html" class="${dossier ? "" : "actif"}">Tous</a>` +
      DATA.dossiers.map((d) => `<a href="photos.html?dossier=${esc(d.id)}" class="${d.id === choix ? "actif" : ""}">${esc(d.nom)}</a>`).join("");
    const liste = DATA.photos.filter((p) => !dossier || p.dossier === dossier.id).sort(parDateDecroissante);
    afficherGrille(document.getElementById("galerie"), liste);
  }

  function pageBiographie() {
    const bio = DATA.biographie || {};
    const img = document.getElementById("bio-img");
    if (img) {
      if (bio.portrait) img.src = bio.portrait;
      img.addEventListener("error", function () { this.onerror = null; this.src = placeholder(2); }, { once: true });
    }
    if (bio.sousTitre) document.getElementById("bio-sous-titre").textContent = bio.sousTitre;
    if (bio.introduction) document.getElementById("bio-intro").textContent = bio.introduction;
    if (bio.demarche) document.getElementById("bio-demarche").textContent = bio.demarche;
    if (bio.materiel) document.getElementById("bio-materiel").textContent = bio.materiel;
  }

  function pageContact() {
    const form = document.getElementById("formContact");
    const statut = document.getElementById("statut");
    form.action = DATA.site.formulaireUrl || "";
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!form.action || form.action.includes("VOTRE_ID")) {
        statut.textContent = "Le formulaire n'est pas encore relié à ta boîte mail : renseigne formulaireUrl dans l'espace admin.";
        return;
      }
      statut.textContent = "Envoi en cours…";
      try {
        const rep = await fetch(form.action, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } });
        if (rep.ok) { form.reset(); statut.textContent = "Merci, ton message a bien été envoyé !"; }
        else statut.textContent = "Une erreur est survenue, réessaie ou écris-moi directement par mail.";
      } catch (err) {
        statut.textContent = "Impossible d'envoyer le message pour le moment. Vérifie ta connexion.";
      }
    });
  }

  /* ---------- Transition douce au clic sur les onglets ---------- */
  function activerTransitionsPages() {
    document.addEventListener("click", (e) => {
      const lien = e.target.closest("a");
      if (!lien) return;

      const href = lien.getAttribute("href");
      // On ignore les liens externes, ancres, ou le bouton mobile qui déplie le sous-menu
      if (!href || href.startsWith("http") || href.startsWith("#") || lien.target === "_blank") return;
      if (lien.parentElement.classList.contains("a-sous-menu") && window.matchMedia("(max-width: 760px)").matches) return;

      e.preventDefault();
      const main = document.querySelector("main");
      if (main) main.classList.add("sortie");

      setTimeout(() => {
        window.location.href = href;
      }, 320);
    });

    // Sécurité si l'utilisateur utilise le bouton "Précédent" du navigateur
    window.addEventListener("pageshow", (e) => {
      if (e.persisted) {
        const main = document.querySelector("main");
        if (main) main.classList.remove("sortie");
      }
    });
  }

  /* ---------- Démarrage (chargement de data.json) ---------- */
  async function init() {
    // 1. On affiche tout de suite l'en-tête et le pied de page pour éviter tout clignotement
    construireEntete();
    construirePied();
    activerTransitionsPages();

    // 2. On charge ensuite les données (dossiers, photos, bio)
    try {
      const rep = await fetch("data.json?v=" + Date.now());
      if (rep.ok) {
        DATA = await rep.json();
        // Mise à jour silencieuse sans recréer le menu (zéro flash)
        const logo = document.getElementById("site-logo");
        const listeDossiers = document.getElementById("liste-dossiers");
        if (logo) logo.textContent = DATA.site.nom;
        if (listeDossiers) listeDossiers.innerHTML = genererSousMenuDossiers();
        construirePied();
      }
    } catch (e) {
      console.warn("Impossible de charger data.json.", e);
    }

    creerLightbox();
    if (page === "accueil") pageAccueil();
    if (page === "photos") pagePhotos();
    if (page === "biographie") pageBiographie();
    if (page === "contact") pageContact();
  }

  init();
})();
