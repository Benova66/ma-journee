/* Ma Journée — analyseur de phrases en français (100 % hors ligne, aucune IA payante)
   Transforme « vendredi commander le terreau à 9h, urgent » en tâche structurée. */
(function (root) {
  'use strict';

  var DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  var MONTHS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
  var NUMW = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, quinze: 15, vingt: 20, trente: 30 };
  var NUMRE = '(\\d+|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|quinze|vingt|trente)';
  var DAYRE = '(?:dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi)';
  var MONTHRE = '(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)';
  var MOMENT = '(?:\\s+(?:matin|soir|midi|apres-midi|aprem|en fin de journee|dans la journee))?';

  // Catégories par défaut + mots-clés (sans accents)
  var CATEGORY_KEYWORDS = [
    ['Commandes', ['commande', 'commander', 'fournisseur', 'reappro', 'reassort', 'reapprovision', 'bon de commande']],
    ['Livraisons', ['livraison', 'livrer', 'reception', 'receptionner', 'palette', 'camion', 'arrivage', 'transporteur', 'quai']],
    ['Stock', ['inventaire', 'stock', 'reserve', 'casse', 'demarque', 'dlc', 'ddm', 'peremption', 'perime']],
    ['Rayon', ['rayon', 'etiquet', 'balisage', 'facing', 'merchandising', 'merch', 'vitrine', 'tete de gondole', 'gondole', 'implantation', 'promo', 'affiche', 'plv', 'prix']],
    ['Équipe', ['equipe', 'planning', 'employe', 'salarie', 'vendeur', 'vendeuse', 'recrut', 'conge', 'reunion', 'brief', 'formation', 'entretien annuel', 'entretien d\'embauche', 'apprenti', 'stagiaire', 'horaires']],
    ['Caisse', ['caisse', 'encaissement', 'monnaie', 'remise en banque', 'banque', 'coffre', 'tpe', 'cheque', 'especes']],
    ['Clients', ['client', 'sav', 'reclamation', 'retour', 'devis client', 'reservation']],
    ['Entretien', ['menage', 'nettoy', 'poubelle', 'dechet', 'arrosage', 'arroser', 'balayer', 'lavage', 'sol ']],
    ['Admin', ['mail', 'appeler', 'telephon', 'rappeler', 'facture', 'compta', 'devis', 'siege', 'rapport', 'chiffre', 'tableau de bord', 'papiers', 'courrier']]
  ];
  var DEFAULT_CATEGORIES = CATEGORY_KEYWORDS.map(function (c) { return c[0]; }).concat(['Autre']);

  function pad(n) { return String(n).padStart(2, '0'); }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseYmd(s) { var p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function addDays(s, n) { var d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); }
  function num(w) { if (w == null) return null; return /^\d+$/.test(w) ? parseInt(w, 10) : (NUMW[w] || null); }

  // Garde la même longueur que l'original pour pouvoir effacer les mêmes positions
  function strip(s) {
    return s.split('').map(function (c) { var n = c.normalize('NFD')[0]; return n.toLowerCase().length === 1 ? n.toLowerCase() : n; }).join('');
  }

  function parseTask(text, todayStr) {
    var today = todayStr || ymd(new Date());
    var orig = String(text || '').replace(/[’`´]/g, "'").replace(/\s+/g, ' ').trim();
    var work = strip(orig);
    var out = { title: '', date: null, time: '', priority: 'normal', category: '', recur: null, found: {} };

    function blank(i, len) {
      var sp = ' '.repeat(len);
      orig = orig.slice(0, i) + sp + orig.slice(i + len);
      work = work.slice(0, i) + sp + work.slice(i + len);
    }
    function take(re) {
      var m = re.exec(work);
      if (m) blank(m.index, m[0].length);
      return m;
    }
    function dayIdx(w) { return DAYS.indexOf(w.replace(/s$/, '')); }

    // ---------- 1. Récurrence ----------
    var every2 = take(/\b(?:toutes les (?:deux|2) semaines|une semaine sur deux|tous les (?:15|quinze|14|quatorze) jours)\b/);
    var m;
    if ((m = take(/\b(?:tous les jours|chaque jour|quotidiennement|tous les matins|chaque matin|tous les soirs|chaque soir)\b/))) {
      out.recur = { freq: 'day', every: 1 };
    } else if ((m = take(new RegExp('\\btous les ' + NUMRE + ' jours\\b')))) {
      out.recur = { freq: 'day', every: num(m[1]) || 1 };
    } else if ((m = take(/\b(?:du lundi au vendredi|en semaine|les jours de semaine|tous les jours ouvres|jours ouvres)\b/))) {
      out.recur = { freq: 'week', every: 1, days: [1, 2, 3, 4, 5] };
    } else if ((m = take(/\b(?:du lundi au samedi|tous les jours sauf (?:le )?dimanche)\b/))) {
      out.recur = { freq: 'week', every: 1, days: [1, 2, 3, 4, 5, 6] };
    } else {
      var wm = new RegExp('\\b(?:tous les|chaque|les)\\s+(' + DAYRE + 's?(?:\\s*(?:,|et)\\s*(?:le\\s+|les\\s+)?' + DAYRE + 's?)*)' + MOMENT + '\\b').exec(work);
      // « tous les lundis », « chaque mardi », « les jeudis » → récurrent ; « les lundi » seul → date simple
      if (wm && (/^(?:tous|chaque)/.test(wm[0]) || /s\b/.test(wm[1].split(/\s*(?:,|et)\s*/)[0]))) {
        blank(wm.index, wm[0].length);
        var days = (wm[1].match(new RegExp(DAYRE, 'g')) || []).map(dayIdx).filter(function (d, i, a) { return d >= 0 && a.indexOf(d) === i; });
        out.recur = { freq: 'week', every: every2 ? 2 : 1, days: days };
      }
    }
    if (!out.recur && every2) {
      out.recur = { freq: 'week', every: 2, days: null };
    }
    if (!out.recur && (m = take(/\b(?:toutes les semaines|chaque semaine|hebdomadaire(?:ment)?|une fois par semaine)\b/))) {
      out.recur = { freq: 'week', every: 1, days: null };
    }
    var monthDay = null;
    if (!out.recur) {
      if ((m = take(/\b(?:tous les|chaque) (\d{1,2})(?:er)? (?:du mois|de chaque mois|de tous les mois)\b/)) ||
          (m = take(/\b(?:le )?(\d{1,2})(?:er)? (?:de chaque mois|de tous les mois|du mois)\b/)) ||
          (m = take(/\b(?:tous les mois|chaque mois|une fois par mois|mensuellement)(?:,? le (\d{1,2})(?:er)?)?\b/))) {
        monthDay = m[1] ? parseInt(m[1], 10) : null;
        out.recur = { freq: 'month', every: 1, day: monthDay };
      }
    }
    if (out.recur && out.recur.freq === 'week' && out.recur.days && out.recur.days.length === 7) {
      out.recur = { freq: 'day', every: 1 };
    }

    // ---------- 2. Date ----------
    var date = null;
    var tdow = parseYmd(today).getDay();
    if (take(new RegExp('\\bapres[- ]demain' + MOMENT + '\\b'))) date = addDays(today, 2);
    else if (take(new RegExp('\\bdemain' + MOMENT + '\\b'))) date = addDays(today, 1);
    else if (take(/\b(?:aujourd'hui|aujourdhui|aujourd hui|ce matin|ce midi|ce soir|cet apres-midi|cet aprem|tout a l'heure|maintenant|dans la journee)\b/)) date = today;
    else if ((m = take(new RegExp('\\bdans ' + NUMRE + ' (jours?|semaines?|mois)\\b')))) {
      var n = num(m[1]) || 1;
      if (/^jour/.test(m[2])) date = addDays(today, n);
      else if (/^semaine/.test(m[2])) date = addDays(today, 7 * n);
      else { var dm = parseYmd(today); dm.setMonth(dm.getMonth() + n); date = ymd(dm); }
    }
    else if (take(/\b(?:(?:au )?debut de )?(?:la )?semaine prochaine\b/)) date = addDays(today, ((8 - tdow) % 7) || 7);
    else if (take(/\b(?:(?:a|pour) la |en )?fin (?:du|de) mois\b/)) { var t = parseYmd(today); date = ymd(new Date(t.getFullYear(), t.getMonth() + 1, 0)); }
    else if ((m = take(new RegExp('\\b(?:le |pour le |au )?(\\d{1,2}|1er|premier) ' + MONTHRE + '(?: (\\d{4}))?\\b')))) {
      var dd = /^(1er|premier)$/.test(m[1]) ? 1 : parseInt(m[1], 10);
      var mo = MONTHS.indexOf(m[2]);
      var ty = parseYmd(today);
      var yy = m[3] ? parseInt(m[3], 10) : ty.getFullYear();
      var cand = new Date(yy, mo, dd);
      if (!m[3] && ymd(cand) < today) cand = new Date(yy + 1, mo, dd);
      date = ymd(cand);
    }
    else if ((m = take(/\b(?:le |pour le |au )?(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2,4}))?\b/))) {
      var d2 = parseInt(m[1], 10), mo2 = parseInt(m[2], 10) - 1;
      var ty2 = parseYmd(today);
      var y2 = m[3] ? parseInt(m[3], 10) : ty2.getFullYear();
      if (y2 < 100) y2 += 2000;
      var c2 = new Date(y2, mo2, d2);
      if (!m[3] && ymd(c2) < today) c2 = new Date(y2 + 1, mo2, d2);
      if (d2 >= 1 && d2 <= 31 && mo2 >= 0 && mo2 < 12) date = ymd(c2);
    }
    else if (!(out.recur && out.recur.freq === 'week' && out.recur.days && out.recur.days.length) &&
             (m = take(new RegExp('\\b(?:ce |le |pour |pour le |d\'ici |avant )?(' + DAYRE + ')(?: (prochain|qui vient|en huit))?' + MOMENT + '\\b')))) {
      var target = DAYS.indexOf(m[1]);
      var delta = (target - tdow + 7) % 7;
      if (delta === 0 && !/^ce /.test(m[0])) delta = 7;
      if (m[2] === 'en huit') delta += 7;
      date = addDays(today, delta);
    }
    else if (!(out.recur && out.recur.freq === 'month') && (m = take(/\b(?:le |pour le |au )(\d{1,2})(?:er)?\b(?!\s*(?:h|heures?)\b)/))) {
      var d3 = parseInt(m[1], 10);
      if (d3 >= 1 && d3 <= 31) {
        var t3 = parseYmd(today);
        var c3 = new Date(t3.getFullYear(), t3.getMonth(), d3);
        if (ymd(c3) < today) c3 = new Date(t3.getFullYear(), t3.getMonth() + 1, d3);
        date = ymd(c3);
      }
    }
    if (date) out.found.date = true;

    // Début d'une récurrence : première occurrence à partir d'aujourd'hui
    if (out.recur) {
      out.found.recur = true;
      if (out.recur.freq === 'month') {
        var md = out.recur.day || (date ? parseYmd(date).getDate() : parseYmd(today).getDate());
        out.recur.day = md;
        if (!date) {
          var tt = parseYmd(today);
          var first = new Date(tt.getFullYear(), tt.getMonth(), Math.min(md, new Date(tt.getFullYear(), tt.getMonth() + 1, 0).getDate()));
          if (ymd(first) < today) first = new Date(tt.getFullYear(), tt.getMonth() + 1, Math.min(md, new Date(tt.getFullYear(), tt.getMonth() + 2, 0).getDate()));
          date = ymd(first);
        }
      } else if (out.recur.freq === 'week') {
        if (!out.recur.days || !out.recur.days.length) {
          out.recur.days = [parseYmd(date || today).getDay()];
        }
        if (!date) {
          for (var i = 0; i < 7; i++) {
            var c = addDays(today, i);
            if (out.recur.days.indexOf(parseYmd(c).getDay()) >= 0) { date = c; break; }
          }
        }
      }
    }
    out.date = date || today;

    // ---------- 3. Heure ----------
    if ((m = take(/\b(?:a |vers |pour |avant |des )?(\d{1,2}) ?h ?(\d{2})?\b/)) ||
        (m = take(/\b(?:a |vers |pour |avant |des )?(\d{1,2}) heures?(?: (\d{1,2}))?\b/)) ||
        (m = take(/\b(?:a |vers |pour |avant )?(\d{1,2}):(\d{2})\b/))) {
      var h = parseInt(m[1], 10), mi = m[2] ? parseInt(m[2], 10) : 0;
      if (h < 24 && mi < 60) { out.time = pad(h) + ':' + pad(mi); out.found.time = true; }
    } else if (take(/\b(?:a |vers |avant )midi\b/)) { out.time = '12:00'; out.found.time = true; }

    // ---------- 4. Priorité ----------
    if (take(/\b(?:c'est )?(?:pas urgent(?:e)?|pas presse|rien ne presse|quand j'ai le temps|si j'ai le temps|si possible|faible priorite|priorite basse|pas prioritaire|a l'occasion)\b/)) {
      out.priority = 'basse'; out.found.priority = true;
    } else if (take(/\b(?:c'est )?(?:tres |super |vraiment )?(?:urgent(?:e)?|en urgence|prioritaire|important(?:e)?|asap|priorite haute|haute priorite|au plus vite|en priorite|imperatif)\b/)) {
      out.priority = 'urgent'; out.found.priority = true;
    }

    // ---------- 5. Catégorie (mots-clés, sans les retirer du titre) ----------
    var w2 = ' ' + work + ' ';
    for (var k = 0; k < CATEGORY_KEYWORDS.length && !out.category; k++) {
      var kws = CATEGORY_KEYWORDS[k][1];
      for (var j = 0; j < kws.length; j++) {
        if (new RegExp('\\b' + kws[j].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(w2)) { out.category = CATEGORY_KEYWORDS[k][0]; out.found.category = true; break; }
      }
    }
    if (!out.category) out.category = 'Autre';

    // ---------- 6. Nettoyage du titre ----------
    var title = orig.replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').replace(/([,;:])(?:\s*[,;:])+/g, '$1').trim();
    var LEAD = /^(?:(?:ok |bon |alors |euh |hey |dis |stp |s'il te plait )?(?:il faut que je |il faut |faut que je |faut |je dois |je dois penser a |penser a |pense a |penses a |n'oublie pas de |ne pas oublier de |ne pas oublier |oublie pas de |rappelle[- ]moi de |rappelle[- ]moi |rappel ?:? |ajoute une tache ?:? |ajoute ?:? |ajouter ?:? |nouvelle tache ?:? |tache ?:? |note ?:? |noter |a faire ?:? |todo ?:? |de |d'|que |et |, |: |- ))+/;
    var TRAIL = /(?:\s+|^)(?:et|de|d'|du|des|le|la|les|a|au|aux|pour|par|en|sur|avec|ce|cet|cette|matin|soir|puis|que|,|;|:|-|\.)$/;
    for (var guard = 0; guard < 6; guard++) {
      var s = strip(title);
      var lm = LEAD.exec(s);
      if (lm && lm[0].length) title = title.slice(lm[0].length).trim();
      s = strip(title);
      var tm = TRAIL.exec(s);
      if (tm) title = title.slice(0, tm.index).trim();
      title = title.replace(/^[,;:.\-\s]+|[,;:\-\s]+$/g, '').trim();
    }
    if (title) title = title.charAt(0).toUpperCase() + title.slice(1);
    out.title = title;
    return out;
  }

  var api = { parseTask: parseTask, DEFAULT_CATEGORIES: DEFAULT_CATEGORIES, strip: strip };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MJParser = api;
})(typeof window !== 'undefined' ? window : this);
