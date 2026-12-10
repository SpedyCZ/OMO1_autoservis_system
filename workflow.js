/**
 * Stavový automat BPMN 2.0 pro IS autoservisu – Oprava a údržba vozidel.
 * Všechny přechody jsou přísně řízeny aktuálním krokem a aktivní rolí.
 */
(function (global) {
  'use strict';

  var AutoServis = global.AutoServis || (global.AutoServis = {});

  var ROLES = {
    PRIJIMACI_TECHNIK: 'Přijímací technik',
    MECHANIK: 'Mechanik',
    SKLADNIK: 'Skladník',
    ZAKAZNIK: 'Zákazník',
    IS_SYSTEM: 'IS autoservisu'
  };

  var ROLE_USERS = {
    'Přijímací technik': 'Bc. Martin Král (Přijímací technik)',
    'Mechanik': 'Karel Dvořáček (Mechanik)',
    'Skladník': 'Petr Beneš (Skladník)',
    'Zákazník': 'Zákazník',
    'IS autoservisu': 'IS autoservisu (Service Task)'
  };

  var STEPPER_STAGES = [
    { id: 0, title: 'Příjem vozidla', subtitle: 'Požadavek, klíče, založení' },
    { id: 1, title: 'Diagnostika & nabídka', subtitle: 'Stanovení ceny a kalkulace' },
    { id: 2, title: 'Schválení ceny', subtitle: 'Rozhodnutí a aktivace' },
    { id: 3, title: 'Sklad & materiál', subtitle: 'Ověření, objednání, výdej' },
    { id: 4, title: 'Servis & kontrola', subtitle: 'Úkony, test, případné navýšení' },
    { id: 5, title: 'Vyúčtování & platba', subtitle: 'Faktura / hotovost' },
    { id: 6, title: 'Předání vozidla', subtitle: 'Vrácení klíčů a vozu' }
  ];

  var WORKFLOW_STEPS = {
    CEKA_NA_PRIJEM: {
      code: 'CEKA_NA_PRIJEM',
      label: 'Čeká na příjem vozidla a klíčů',
      bpmnName: 'Převzít klíče a vozidlo / Založit zakázku v IS',
      role: ROLES.PRIJIMACI_TECHNIK,
      stageIndex: 0,
      isTerminal: false,
      isCancelledBranch: false
    },
    CEKA_NA_DIAGNOSTIKU_VSTUPNI: {
      code: 'CEKA_NA_DIAGNOSTIKU_VSTUPNI',
      label: 'Vstupní diagnostika a určení materiálu',
      bpmnName: 'Provést diagnostiku a zaznamenat potřebný materiál do IS',
      role: ROLES.MECHANIK,
      stageIndex: 1,
      isTerminal: false,
      isCancelledBranch: false
    },
    PRIPRAVENA_NABIDKA: {
      code: 'PRIPRAVENA_NABIDKA',
      label: 'Cenová nabídka připravena ke sdělení',
      bpmnName: 'Sdělit cenovou nabídku',
      role: ROLES.PRIJIMACI_TECHNIK,
      stageIndex: 1,
      isTerminal: false,
      isCancelledBranch: false
    },
    CEKA_NA_SCHVALENI_NABIDKY: {
      code: 'CEKA_NA_SCHVALENI_NABIDKY',
      label: 'Čekání na rozhodnutí zákazníka ohledně ceny',
      bpmnName: 'Souhlasí zákazník s cenou?',
      role: ROLES.ZAKAZNIK,
      stageIndex: 2,
      isTerminal: false,
      isCancelledBranch: false
    },
    NABIDKA_ODMITNUTA: {
      code: 'NABIDKA_ODMITNUTA',
      label: 'Nabídka odmítnuta – čeká na zrušení v IS',
      bpmnName: 'Zrušit zakázku v IS',
      role: ROLES.PRIJIMACI_TECHNIK,
      stageIndex: 2,
      isTerminal: false,
      isCancelledBranch: true
    },
    VRACENI_PO_ODMITNUTI: {
      code: 'VRACENI_PO_ODMITNUTI',
      label: 'Zakázka zrušena – vrácení klíčů a vozidla',
      bpmnName: 'Vrátit klíče a vozidlo',
      role: ROLES.PRIJIMACI_TECHNIK,
      stageIndex: 6,
      isTerminal: false,
      isCancelledBranch: true
    },
    UKONCENO_ODMITNUTIM: {
      code: 'UKONCENO_ODMITNUTIM',
      label: 'Zákazník odmítl výši ceny za servis',
      bpmnName: 'Zákazník odmítl výši ceny za servis (Konec)',
      role: null,
      stageIndex: 6,
      isTerminal: true,
      isCancelledBranch: true
    },
    NABIDKA_SCHVALENA: {
      code: 'NABIDKA_SCHVALENA',
      label: 'Nabídka schválena – čeká na aktivaci v IS',
      bpmnName: 'Označit zakázku v IS jako aktivní',
      role: ROLES.PRIJIMACI_TECHNIK,
      stageIndex: 2,
      isTerminal: false,
      isCancelledBranch: false
    },
    CEKA_NA_DODANI_MATERIALU: {
      code: 'CEKA_NA_DODANI_MATERIALU',
      label: 'Čekání na dodání materiálu od dodavatele',
      bpmnName: 'Čekání na dodání materiálu',
      role: ROLES.SKLADNIK,
      stageIndex: 3,
      isTerminal: false,
      isCancelledBranch: false
    },
    MATERIAL_DORUCEN_K_NASKLADNENI: {
      code: 'MATERIAL_DORUCEN_K_NASKLADNENI',
      label: 'Zásilka doručena – převzetí a naskladnění',
      bpmnName: 'Převzít, naskladnit a zapsat naskladnění do IS',
      role: ROLES.SKLADNIK,
      stageIndex: 3,
      isTerminal: false,
      isCancelledBranch: false
    },
    MATERIAL_REZERVOVAN: {
      code: 'MATERIAL_REZERVOVAN',
      label: 'Materiál rezervován – vyžádání výdeje',
      bpmnName: 'Vyžádat vydání servisního materiálu',
      role: ROLES.MECHANIK,
      stageIndex: 3,
      isTerminal: false,
      isCancelledBranch: false
    },
    CEKA_NA_VYDEJ_MATERIALU: {
      code: 'CEKA_NA_VYDEJ_MATERIALU',
      label: 'Materiál vyžádán – výdej a odpis ze skladu',
      bpmnName: 'Vydat materiál a odepsat materiál z IS',
      role: ROLES.SKLADNIK,
      stageIndex: 3,
      isTerminal: false,
      isCancelledBranch: false
    },
    PRIPRAVENO_K_SERVISU: {
      code: 'PRIPRAVENO_K_SERVISU',
      label: 'Servis vozidla a zápis provedených úkonů',
      bpmnName: 'Servisovat vozidlo a zapsat provedené úkony do IS',
      role: ROLES.MECHANIK,
      stageIndex: 4,
      isTerminal: false,
      isCancelledBranch: false
    },
    CEKA_NA_VYSTUPNI_DIAGNOSTIKU: {
      code: 'CEKA_NA_VYSTUPNI_DIAGNOSTIKU',
      label: 'Výstupní diagnostika funkčnosti vozidla',
      bpmnName: 'Provést výstupní diagnostiku – Je vozidlo funkční?',
      role: ROLES.MECHANIK,
      stageIndex: 4,
      isTerminal: false,
      isCancelledBranch: false
    },
    CEKA_NA_DODATECNY_MATERIAL: {
      code: 'CEKA_NA_DODATECNY_MATERIAL',
      label: 'Vozidlo nefunkční – zápis dodatečného materiálu',
      bpmnName: 'Zaznamenat dodatečný servisní materiál do IS',
      role: ROLES.MECHANIK,
      stageIndex: 4,
      isTerminal: false,
      isCancelledBranch: false
    },
    CEKA_NA_SCHVALENI_NAVYSENI: {
      code: 'CEKA_NA_SCHVALENI_NAVYSENI',
      label: 'Oprava pozastavena – čekání na souhlas s navýšením',
      bpmnName: 'Souhlasí zákazník s navýšením?',
      role: ROLES.ZAKAZNIK,
      stageIndex: 4,
      isTerminal: false,
      isCancelledBranch: false
    },
    CEKA_NA_VOLBU_PLATBY: {
      code: 'CEKA_NA_VOLBU_PLATBY',
      label: 'Zakázka uzavřena – čekání na volbu a úhradu platby',
      bpmnName: 'Jakým způsobem bude zákazník platit?',
      role: ROLES.ZAKAZNIK,
      stageIndex: 5,
      isTerminal: false,
      isCancelledBranch: false
    },
    CEKA_NA_HOTOVOST_TECHNIKEM: {
      code: 'CEKA_NA_HOTOVOST_TECHNIKEM',
      label: 'Platba hotově – čeká na potvrzení příjmu technikem',
      bpmnName: 'Platba hotově přijata',
      role: ROLES.PRIJIMACI_TECHNIK,
      stageIndex: 5,
      isTerminal: false,
      isCancelledBranch: false
    },
    ZAPLACENO_CEKA_NA_VYDEJ: {
      code: 'ZAPLACENO_CEKA_NA_VYDEJ',
      label: 'Uhrazeno – vrácení klíčů a vozidla zákazníkovi',
      bpmnName: 'Vrátit klíče a vozidlo',
      role: ROLES.PRIJIMACI_TECHNIK,
      stageIndex: 6,
      isTerminal: false,
      isCancelledBranch: false
    },
    VYDANO_ZAPLACENO: {
      code: 'VYDANO_ZAPLACENO',
      label: 'Zaplacené vozidlo vyzvednuto',
      bpmnName: 'Zaplacené vozidlo vyzvednuto (Konec)',
      role: null,
      stageIndex: 6,
      isTerminal: true,
      isCancelledBranch: false
    }
  };

  function getStepMeta(stepCode) {
    return WORKFLOW_STEPS[stepCode] || {
      code: stepCode,
      label: stepCode,
      bpmnName: stepCode,
      role: null,
      stageIndex: 0,
      isTerminal: false,
      isCancelledBranch: false
    };
  }

  function getOrderById(db, idZakazky) {
    return AutoServis.Data.findById(db.zakazky, 'id_zakazky', idZakazky);
  }

  function assertRole(activeRole, expectedRole) {
    if (activeRole !== expectedRole) {
      throw new Error(
        'Neoprávněný přístup: tento krok může provést pouze role „' +
          expectedRole +
          '“ (aktuálně přepnuto na „' +
          activeRole +
          '“).'
      );
    }
  }

  function assertStep(zakazka, allowedSteps) {
    var list = Array.isArray(allowedSteps) ? allowedSteps : [allowedSteps];
    if (list.indexOf(zakazka.workflow_krok) === -1) {
      throw new Error(
        'Neplatný přechod stavového automatu: zakázka ' +
          zakazka.cislo_zakazky +
          ' je ve stavu „' +
          getStepMeta(zakazka.workflow_krok).label +
          '“.'
      );
    }
  }

  function addLog(db, zakazka, opts) {
    var entry = {
      id_logu: AutoServis.Data.nextId('LOG', db.audit_log, 'id_logu'),
      id_zakazky: zakazka ? zakazka.id_zakazky : null,
      cislo_zakazky: zakazka ? zakazka.cislo_zakazky : 'SYSTÉM',
      datum_cas: new Date().toISOString(),
      role: opts.role,
      uzivatel: opts.uzivatel || ROLE_USERS[opts.role] || opts.role,
      typ_kroku: opts.typ_kroku || 'User Task',
      bpmn_id: opts.bpmn_id || '',
      akce: opts.akce,
      detail: opts.detail || '',
      predchozi_krok: opts.predchozi_krok !== undefined ? opts.predchozi_krok : (zakazka ? zakazka.workflow_krok : null),
      novy_krok: opts.novy_krok !== undefined ? opts.novy_krok : (zakazka ? zakazka.workflow_krok : null)
    };
    db.audit_log.push(entry);
    return entry;
  }

  function addMessage(db, zakazka, opts) {
    var msg = {
      id_zpravy: AutoServis.Data.nextId('MSG', db.zpravy, 'id_zpravy'),
      id_zakazky: zakazka.id_zakazky,
      odesilatel: opts.odesilatel,
      prijemce: opts.prijemce,
      nazev_toku: opts.nazev_toku,
      obsah: opts.obsah,
      datum_cas: new Date().toISOString()
    };
    db.zpravy.push(msg);
    return msg;
  }

  function getCustomerDisplayName(db, idZakaznika) {
    var z = AutoServis.Data.findById(db.zakaznici, 'id_zakaznika', idZakaznika);
    return z ? z.jmeno + ' ' + z.prijmeni : 'Zákazník';
  }

  function getOrderMaterials(db, idZakazky, filterStatus) {
    var result = [];
    for (var i = 0; i < db.polozky_materialu.length; i++) {
      var p = db.polozky_materialu[i];
      if (p.id_zakazky === idZakazky) {
        if (!filterStatus || p.stav === filterStatus) {
          result.push(p);
        }
      }
    }
    return result;
  }

  function getOrderSupplierOrders(db, idZakazky, filterStatus) {
    var result = [];
    for (var i = 0; i < db.objednavky_dodavateli.length; i++) {
      var o = db.objednavky_dodavateli[i];
      if (o.id_zakazky === idZakazky) {
        if (!filterStatus || o.stav === filterStatus) {
          result.push(o);
        }
      }
    }
    return result;
  }

  function getOrderPayment(db, idZakazky) {
    for (var i = 0; i < db.platby.length; i++) {
      if (db.platby[i].id_zakazky === idZakazky) return db.platby[i];
    }
    return null;
  }

  function computeVatBreakdown(laborNet, materialNet, dphSazba) {
    var prace = AutoServis.Data.round2(laborNet);
    var mat = AutoServis.Data.round2(materialNet);
    var zaklad = AutoServis.Data.round2(prace + mat);
    var dph = AutoServis.Data.round2(zaklad * dphSazba);
    var celkem = AutoServis.Data.round2(zaklad + dph);
    return {
      prace_bez_dph: prace,
      material_bez_dph: mat,
      zaklad_bez_dph: zaklad,
      dph_castka: dph,
      celkem_s_dph: celkem,
      vytvoreno: new Date().toISOString()
    };
  }

  function sanitizeMaterialsList(db, rawList) {
    var list = Array.isArray(rawList) ? rawList : [];
    var clean = [];
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (!m || !m.id_materialu) continue;
      var matCard = AutoServis.Data.findById(db.servisni_material, 'id_materialu', m.id_materialu);
      var qty = Math.floor(Number(m.pozadovane_mnozstvi));
      if (!matCard || isNaN(qty) || qty <= 0) continue;
      clean.push({ matCard: matCard, qty: qty });
    }
    return clean;
  }

  function sanitizeLaborList(rawList) {
    var list = Array.isArray(rawList) ? rawList : [];
    var clean = [];
    for (var i = 0; i < list.length; i++) {
      var l = list[i];
      if (!l || !l.nazev_ukonu || !String(l.nazev_ukonu).trim()) continue;
      var hours = Number(l.odpracovane_hodiny);
      var rate = Number(l.hodinova_sazba);
      if (isNaN(hours) || hours <= 0 || isNaN(rate) || rate < 0) continue;
      clean.push({
        nazev_ukonu: String(l.nazev_ukonu).trim(),
        odpracovane_hodiny: hours,
        hodinova_sazba: rate,
        cena_celkem: AutoServis.Data.round2(hours * rate),
        popis: String(l.popis || '').trim()
      });
    }
    return clean;
  }

  // =========================================================================
  // INTERNÍ SERVICE TASKY (Lane: IS autoservisu)
  // =========================================================================

  /**
   * Activity_0nn04v7: Vytvořit cenovou nabídku zakázky z IS
   */
  function serviceCreatePriceQuote(db, zakazka) {
    var laborNet = 0;
    var laborList = zakazka.odhad_prace || [];
    for (var i = 0; i < laborList.length; i++) {
      laborNet += Number(laborList[i].cena_celkem) || 0;
    }

    var matNet = 0;
    var items = getOrderMaterials(db, zakazka.id_zakazky);
    for (var j = 0; j < items.length; j++) {
      if (items[j].stav !== 'Zrušeno') {
        matNet += (Number(items[j].jednotkova_cena) || 0) * (Number(items[j].pozadovane_mnozstvi) || 0);
      }
    }

    var breakdown = computeVatBreakdown(laborNet, matNet, db.dph_sazba);
    zakazka.nabidka_rozpis = breakdown;
    zakazka.odhadovana_cena = breakdown.celkem_s_dph;

    var prev = zakazka.workflow_krok;
    zakazka.workflow_krok = 'PRIPRAVENA_NABIDKA';

    addLog(db, zakazka, {
      role: ROLES.IS_SYSTEM,
      typ_kroku: 'Service Task',
      bpmn_id: 'Activity_0nn04v7',
      akce: 'Vytvořit cenovou nabídku zakázky z IS',
      detail:
        'Kalkulace: práce ' +
        AutoServis.Data.formatCZK(breakdown.prace_bez_dph) +
        ' + díly ' +
        AutoServis.Data.formatCZK(breakdown.material_bez_dph) +
        ' bez DPH = ' +
        AutoServis.Data.formatCZK(breakdown.celkem_s_dph) +
        ' s DPH.',
      predchozi_krok: prev,
      novy_krok: 'PRIPRAVENA_NABIDKA'
    });
  }

  /**
   * Gateway_0x5t0ec -> Activity_0c7yyls -> Gateway_06gfjwl -> (Activity_0b3mqrf | Activity_0gc4vb2)
   */
  function runMaterialRouting(db, zakazka) {
    var pendingItems = getOrderMaterials(db, zakazka.id_zakazky, 'Požadováno');

    if (pendingItems.length === 0) {
      var prevNoMat = zakazka.workflow_krok;
      zakazka.workflow_krok = 'PRIPRAVENO_K_SERVISU';
      addLog(db, zakazka, {
        role: ROLES.IS_SYSTEM,
        typ_kroku: 'Gateway',
        bpmn_id: 'Gateway_0x5t0ec',
        akce: 'Brána „Je zapotřebí nějaký materiál?“ → Ne',
        detail: 'Zakázka nevyžaduje další materiál ze skladu, přechází přímo na servis vozidla.',
        predchozi_krok: prevNoMat,
        novy_krok: 'PRIPRAVENO_K_SERVISU'
      });
      return;
    }

    addLog(db, zakazka, {
      role: ROLES.IS_SYSTEM,
      typ_kroku: 'Gateway',
      bpmn_id: 'Gateway_0x5t0ec',
      akce: 'Brána „Je zapotřebí nějaký materiál?“ → Ano',
      detail: 'Počet čekajících položek materiálu k ověření: ' + pendingItems.length + '.',
      predchozi_krok: zakazka.workflow_krok,
      novy_krok: zakazka.workflow_krok
    });

    // Agregace požadovaného množství podle id_materialu
    var neededByMat = {};
    for (var i = 0; i < pendingItems.length; i++) {
      var item = pendingItems[i];
      neededByMat[item.id_materialu] = (neededByMat[item.id_materialu] || 0) + Number(item.pozadovane_mnozstvi);
    }

    // Activity_0c7yyls: Ověřit dostupnost servisního materiálu v IS
    var missingList = [];
    var availabilityDetails = [];
    var matIds = Object.keys(neededByMat);
    for (var k = 0; k < matIds.length; k++) {
      var matId = matIds[k];
      var mat = AutoServis.Data.findById(db.servisni_material, 'id_materialu', matId);
      var reqQty = neededByMat[matId];
      var freeQty = AutoServis.Data.getFreeStock(mat);
      var missingQty = Math.max(0, reqQty - freeQty);
      availabilityDetails.push(
        (mat ? mat.kod_dilu : matId) + ': požadováno ' + reqQty + ' ks, volné ' + freeQty + ' ks'
      );
      if (missingQty > 0 && mat) {
        missingList.push({ mat: mat, missingQty: missingQty });
      }
    }

    addLog(db, zakazka, {
      role: ROLES.IS_SYSTEM,
      typ_kroku: 'Service Task',
      bpmn_id: 'Activity_0c7yyls',
      akce: 'Ověřit dostupnost servisního materiálu v IS',
      detail: availabilityDetails.join('; '),
      predchozi_krok: zakazka.workflow_krok,
      novy_krok: zakazka.workflow_krok
    });

    if (missingList.length > 0) {
      // Gateway_06gfjwl -> Ne -> Activity_0b3mqrf: Objednat materiál u dodavatele přes IS
      var createdOrders = [];
      for (var m = 0; m < missingList.length; m++) {
        var miss = missingList[m];
        var dod = AutoServis.Data.findById(db.dodavatele, 'id_dodavatele', miss.mat.id_dodavatele);
        var lhuta = dod ? dod.dodaci_lhuta_dny : 2;
        var nowIso = new Date().toISOString();
        var obj = {
          id_objednavky: AutoServis.Data.nextId('OBJ', db.objednavky_dodavateli, 'id_objednavky'),
          id_dodavatele: miss.mat.id_dodavatele,
          id_materialu: miss.mat.id_materialu,
          id_zakazky: zakazka.id_zakazky,
          mnozstvi: miss.missingQty,
          datum_objednani: nowIso,
          ocekavane_dodani: AutoServis.Data.addDaysIso(nowIso, lhuta),
          stav: 'Odesláno',
          doruceno: false
        };
        db.objednavky_dodavateli.push(obj);
        createdOrders.push(
          obj.id_objednavky + ' (' + miss.mat.kod_dilu + ' × ' + miss.missingQty + ' ks u ' + (dod ? dod.nazev : obj.id_dodavatele) + ')'
        );
      }

      var prevWait = zakazka.workflow_krok;
      zakazka.workflow_krok = 'CEKA_NA_DODANI_MATERIALU';

      addLog(db, zakazka, {
        role: ROLES.IS_SYSTEM,
        typ_kroku: 'Service Task',
        bpmn_id: 'Activity_0b3mqrf',
        akce: 'Objednat materiál u dodavatele přes IS',
        detail: 'Brána „Je materiál skladem?“ → Ne. Vytvořena B2B objednávka: ' + createdOrders.join(', ') + '.',
        predchozi_krok: prevWait,
        novy_krok: 'CEKA_NA_DODANI_MATERIALU'
      });
      return;
    }

    // Gateway_06gfjwl -> Ano -> Activity_0gc4vb2: Zarezervovat materiál v IS
    serviceReserveMaterial(db, zakazka, 'Brána „Je materiál skladem?“ → Ano. ');
  }

  /**
   * Activity_0gc4vb2: Zarezervovat materiál v IS
   */
  function serviceReserveMaterial(db, zakazka, prefixDetail) {
    var pendingItems = getOrderMaterials(db, zakazka.id_zakazky, 'Požadováno');
    var reservedNotes = [];

    for (var i = 0; i < pendingItems.length; i++) {
      var item = pendingItems[i];
      var mat = AutoServis.Data.findById(db.servisni_material, 'id_materialu', item.id_materialu);
      if (!mat) continue;
      mat.mnozstvi_rezervovane = (Number(mat.mnozstvi_rezervovane) || 0) + Number(item.pozadovane_mnozstvi);
      item.stav = 'Rezervováno';
      reservedNotes.push(mat.kod_dilu + ' × ' + item.pozadovane_mnozstvi + ' ks');
    }

    var prev = zakazka.workflow_krok;
    zakazka.workflow_krok = 'MATERIAL_REZERVOVAN';

    addLog(db, zakazka, {
      role: ROLES.IS_SYSTEM,
      typ_kroku: 'Service Task',
      bpmn_id: 'Activity_0gc4vb2',
      akce: 'Zarezervovat materiál v IS',
      detail: (prefixDetail || '') + 'Rezervováno na skladě: ' + reservedNotes.join(', ') + '.',
      predchozi_krok: prev,
      novy_krok: 'MATERIAL_REZERVOVAN'
    });
  }

  /**
   * Activity_0ttbzb6 -> Activity_0sdbbzr -> Activity_1twti8m -> Activity_06a57k5
   */
  function serviceCloseOrderAndRequestPayment(db, zakazka) {
    var laborNet = 0;
    for (var i = 0; i < db.servisni_ukony.length; i++) {
      if (db.servisni_ukony[i].id_zakazky === zakazka.id_zakazky) {
        laborNet += Number(db.servisni_ukony[i].cena_celkem) || 0;
      }
    }

    var matNet = 0;
    var odepsane = getOrderMaterials(db, zakazka.id_zakazky, 'Odepsáno');
    for (var j = 0; j < odepsane.length; j++) {
      matNet += (Number(odepsane[j].jednotkova_cena) || 0) * (Number(odepsane[j].pozadovane_mnozstvi) || 0);
    }

    var breakdown = computeVatBreakdown(laborNet, matNet, db.dph_sazba);
    zakazka.konecna_cena_rozpis = breakdown;
    zakazka.konecna_cena = breakdown.celkem_s_dph;

    var prev = zakazka.workflow_krok;

    // Activity_0ttbzb6: Vypočítat konečnou cenu zakázky
    addLog(db, zakazka, {
      role: ROLES.IS_SYSTEM,
      typ_kroku: 'Service Task',
      bpmn_id: 'Activity_0ttbzb6',
      akce: 'Vypočítat konečnou cenu zakázky',
      detail:
        'Skutečné úkony ' +
        AutoServis.Data.formatCZK(breakdown.prace_bez_dph) +
        ' + odepsaný materiál ' +
        AutoServis.Data.formatCZK(breakdown.material_bez_dph) +
        ' bez DPH + DPH 21 % (' +
        AutoServis.Data.formatCZK(breakdown.dph_castka) +
        ') = ' +
        AutoServis.Data.formatCZK(breakdown.celkem_s_dph) +
        ' s DPH.',
      predchozi_krok: prev,
      novy_krok: 'CEKA_NA_VOLBU_PLATBY'
    });

    // Vytvoření nebo aktualizace entity Platba / Faktura
    var existingPlatba = getOrderPayment(db, zakazka.id_zakazky);
    if (!existingPlatba) {
      existingPlatba = {
        id_platby: AutoServis.Data.nextId('PLT', db.platby, 'id_platby'),
        id_zakazky: zakazka.id_zakazky,
        cislo_faktury: AutoServis.Data.nextInvoiceNumber(db.platby),
        zpusob_platby: null,
        castka: breakdown.celkem_s_dph,
        stav_platby: 'Čeká',
        datum_uhrady: null,
        posledni_chyba: null
      };
      db.platby.push(existingPlatba);
    } else {
      existingPlatba.castka = breakdown.celkem_s_dph;
    }

    // Activity_0sdbbzr: Označit zakázku v IS jako uzavřenou
    zakazka.stav = 'Uzavřená';
    zakazka.datum_uzavreni = new Date().toISOString();
    zakazka.workflow_krok = 'CEKA_NA_VOLBU_PLATBY';

    addLog(db, zakazka, {
      role: ROLES.IS_SYSTEM,
      typ_kroku: 'Service Task',
      bpmn_id: 'Activity_0sdbbzr',
      akce: 'Označit zakázku v IS jako uzavřenou',
      detail:
        'Stav zakázky nastaven na „Uzavřená“, vystavena faktura ' +
        existingPlatba.cislo_faktury +
        ' na částku ' +
        AutoServis.Data.formatCZK(existingPlatba.castka) +
        '.',
      predchozi_krok: prev,
      novy_krok: 'CEKA_NA_VOLBU_PLATBY'
    });

    // Activity_1twti8m: Oznámit uzavření zakázky
    addMessage(db, zakazka, {
      odesilatel: ROLES.IS_SYSTEM,
      prijemce: ROLES.ZAKAZNIK,
      nazev_toku: 'Oznámení',
      obsah:
        'Zakázka ' +
        zakazka.cislo_zakazky +
        ' byla označena jako uzavřená. Konečná cena činí ' +
        AutoServis.Data.formatCZK(zakazka.konecna_cena) +
        ' s DPH (doklad ' +
        existingPlatba.cislo_faktury +
        ').'
    });
    addLog(db, zakazka, {
      role: ROLES.IS_SYSTEM,
      typ_kroku: 'Send Task',
      bpmn_id: 'Activity_1twti8m',
      akce: 'Oznámit uzavření zakázky',
      detail: 'Odesláno oznámení zákazníkovi (' + getCustomerDisplayName(db, zakazka.id_zakaznika) + ').',
      predchozi_krok: 'CEKA_NA_VOLBU_PLATBY',
      novy_krok: 'CEKA_NA_VOLBU_PLATBY'
    });

    // Activity_06a57k5: Zeptat se na způsob platby
    addMessage(db, zakazka, {
      odesilatel: ROLES.IS_SYSTEM,
      prijemce: ROLES.ZAKAZNIK,
      nazev_toku: 'Způsob platby',
      obsah:
        'Prosíme o zvolení způsobu platby (Platba na fakturu nebo Platba hotově) pro zakázku ' +
        zakazka.cislo_zakazky +
        '.'
    });
    addLog(db, zakazka, {
      role: ROLES.IS_SYSTEM,
      typ_kroku: 'Send Task',
      bpmn_id: 'Activity_06a57k5',
      akce: 'Zeptat se na způsob platby',
      detail: 'Zákazník vyzván k volbě způsobu platby (Faktura / Hotově).',
      predchozi_krok: 'CEKA_NA_VOLBU_PLATBY',
      novy_krok: 'CEKA_NA_VOLBU_PLATBY'
    });
  }

  // =========================================================================
  // VEŘEJNÉ AKCE PRO JEDNOTLIVÉ ROLE
  // =========================================================================

  /**
   * Zákazník: Předat požadavek na servis (Activity_0rabcmx)
   */
  function customerSubmitRequest(db, activeRole, payload) {
    assertRole(activeRole, ROLES.ZAKAZNIK);

    var idZakaznika = payload.id_zakaznika;
    var idVozidla = payload.id_vozidla;

    if (!payload.popis_pozadavku || !String(payload.popis_pozadavku).trim()) {
      throw new Error('Vyplňte popis požadovaného servisu nebo závady.');
    }

    if (payload.newCustomer) {
      var nc = payload.newCustomer;
      if (!nc.jmeno || !nc.prijmeni || !nc.telefon) {
        throw new Error('Vyplňte jméno, příjmení a telefon zákazníka.');
      }
      var newCust = {
        id_zakaznika: AutoServis.Data.nextId('ZAKZ', db.zakaznici, 'id_zakaznika'),
        jmeno: nc.jmeno.trim(),
        prijmeni: nc.prijmeni.trim(),
        telefon: nc.telefon.trim(),
        email: (nc.email || '').trim(),
        adresa: (nc.adresa || '').trim(),
        fakturacni_udaje: (nc.fakturacni_udaje || 'Soukromá osoba').trim()
      };
      db.zakaznici.push(newCust);
      idZakaznika = newCust.id_zakaznika;
    }

    if (payload.newVehicle) {
      var nv = payload.newVehicle;
      if (!nv.spz || !nv.znacka || !nv.model) {
        throw new Error('Vyplňte SPZ, značku a model vozidla.');
      }
      var newVeh = {
        id_vozidla: AutoServis.Data.nextId('VOZ', db.vozidla, 'id_vozidla'),
        id_zakaznika: idZakaznika,
        spz: nv.spz.trim().toUpperCase(),
        vin: (nv.vin || '').trim().toUpperCase(),
        znacka: nv.znacka.trim(),
        model: nv.model.trim(),
        rok_vyroby: Number(nv.rok_vyroby) || new Date().getFullYear(),
        stav_tachometru: Number(nv.stav_tachometru) || 0
      };
      db.vozidla.push(newVeh);
      idVozidla = newVeh.id_vozidla;
    }

    if (!idZakaznika || !idVozidla) {
      throw new Error('Vyberte zákazníka a vozidlo.');
    }

    var zakazka = {
      id_zakazky: AutoServis.Data.nextId('ORD', db.zakazky, 'id_zakazky'),
      cislo_zakazky: AutoServis.Data.nextOrderNumber(db.zakazky),
      id_zakaznika: idZakaznika,
      id_vozidla: idVozidla,
      datum_prijeti: new Date().toISOString(),
      popis_pozadavku: String(payload.popis_pozadavku).trim(),
      stav: 'Nová',
      workflow_krok: 'CEKA_NA_PRIJEM',
      lze_stanovit_cenu: null,
      odhadovana_cena: 0,
      navyseni_ceny: 0,
      konecna_cena: 0,
      datum_uzavreni: null,
      klice_prevzaty: false,
      vozidlo_prevzato: false,
      klice_vraceny: false,
      vozidlo_vraceno: false,
      smycka_navyseni: 0,
      odhad_prace: [],
      nabidka_rozpis: null,
      pending_navyseni: null,
      konecna_cena_rozpis: null
    };

    db.zakazky.push(zakazka);
    var custName = getCustomerDisplayName(db, idZakaznika);

    addMessage(db, zakazka, {
      odesilatel: ROLES.ZAKAZNIK,
      prijemce: ROLES.PRIJIMACI_TECHNIK,
      nazev_toku: 'Požadavek na servis',
      obsah: 'Nový požadavek od ' + custName + ': ' + zakazka.popis_pozadavku
    });

    addLog(db, zakazka, {
      role: ROLES.ZAKAZNIK,
      uzivatel: custName,
      typ_kroku: 'Send Task',
      bpmn_id: 'Activity_0rabcmx',
      akce: 'Předat požadavek na servis',
      detail: 'Požadavek odeslán přijímacímu technikovi. Zákazník předá klíče a vozidlo při příjmu.',
      predchozi_krok: null,
      novy_krok: 'CEKA_NA_PRIJEM'
    });

    AutoServis.Data.saveDB(db);
    return zakazka;
  }

  /**
   * Přijímací technik: Převzít klíče a vozidlo, založit zakázku v IS a rozhodnout Gateway_0sy3rej
   * Podporuje jak dokončení příjmu požadavku z webu (CEKA_NA_PRIJEM), tak přímý příjem na pobočce.
   */
  function technicianIntakeOrder(db, activeRole, payload) {
    assertRole(activeRole, ROLES.PRIJIMACI_TECHNIK);

    if (!payload.klice_prevzaty || !payload.vozidlo_prevzato) {
      throw new Error('Pro založení zakázky musíte potvrdit převzetí klíčů i samotného vozidla.');
    }

    var zakazka = null;
    if (payload.id_zakazky) {
      zakazka = getOrderById(db, payload.id_zakazky);
      if (!zakazka) throw new Error('Zakázka nebyla nalezena.');
      assertStep(zakazka, 'CEKA_NA_PRIJEM');
      if (payload.popis_pozadavku && String(payload.popis_pozadavku).trim()) {
        zakazka.popis_pozadavku = String(payload.popis_pozadavku).trim();
      }
      if (payload.stav_tachometru) {
        var vehExist = AutoServis.Data.findById(db.vozidla, 'id_vozidla', zakazka.id_vozidla);
        if (vehExist) vehExist.stav_tachometru = Number(payload.stav_tachometru);
      }
    } else {
      if (!payload.popis_pozadavku || !String(payload.popis_pozadavku).trim()) {
        throw new Error('Vyplňte popis požadovaného servisu nebo závady.');
      }
      var idZakaznika = payload.id_zakaznika;
      var idVozidla = payload.id_vozidla;

      if (payload.newCustomer) {
        var nc = payload.newCustomer;
        if (!nc.jmeno || !nc.prijmeni || !nc.telefon) {
          throw new Error('Vyplňte jméno, příjmení a telefon zákazníka.');
        }
        var newCust = {
          id_zakaznika: AutoServis.Data.nextId('ZAKZ', db.zakaznici, 'id_zakaznika'),
          jmeno: nc.jmeno.trim(),
          prijmeni: nc.prijmeni.trim(),
          telefon: nc.telefon.trim(),
          email: (nc.email || '').trim(),
          adresa: (nc.adresa || '').trim(),
          fakturacni_udaje: (nc.fakturacni_udaje || 'Soukromá osoba').trim()
        };
        db.zakaznici.push(newCust);
        idZakaznika = newCust.id_zakaznika;
      }

      if (payload.newVehicle) {
        var nv = payload.newVehicle;
        if (!nv.spz || !nv.znacka || !nv.model) {
          throw new Error('Vyplňte SPZ, značku a model vozidla.');
        }
        var newVeh = {
          id_vozidla: AutoServis.Data.nextId('VOZ', db.vozidla, 'id_vozidla'),
          id_zakaznika: idZakaznika,
          spz: nv.spz.trim().toUpperCase(),
          vin: (nv.vin || '').trim().toUpperCase(),
          znacka: nv.znacka.trim(),
          model: nv.model.trim(),
          rok_vyroby: Number(nv.rok_vyroby) || new Date().getFullYear(),
          stav_tachometru: Number(nv.stav_tachometru) || 0
        };
        db.vozidla.push(newVeh);
        idVozidla = newVeh.id_vozidla;
      }

      if (!idZakaznika || !idVozidla) {
        throw new Error('Vyberte zákazníka a vozidlo.');
      }

      zakazka = {
        id_zakazky: AutoServis.Data.nextId('ORD', db.zakazky, 'id_zakazky'),
        cislo_zakazky: AutoServis.Data.nextOrderNumber(db.zakazky),
        id_zakaznika: idZakaznika,
        id_vozidla: idVozidla,
        datum_prijeti: new Date().toISOString(),
        popis_pozadavku: String(payload.popis_pozadavku).trim(),
        stav: 'Nová',
        workflow_krok: 'CEKA_NA_PRIJEM',
        lze_stanovit_cenu: null,
        odhadovana_cena: 0,
        navyseni_ceny: 0,
        konecna_cena: 0,
        datum_uzavreni: null,
        klice_prevzaty: false,
        vozidlo_prevzato: false,
        klice_vraceny: false,
        vozidlo_vraceno: false,
        smycka_navyseni: 0,
        odhad_prace: [],
        nabidka_rozpis: null,
        pending_navyseni: null,
        konecna_cena_rozpis: null
      };
      db.zakazky.push(zakazka);

      addMessage(db, zakazka, {
        odesilatel: ROLES.ZAKAZNIK,
        prijemce: ROLES.PRIJIMACI_TECHNIK,
        nazev_toku: 'Požadavek na servis',
        obsah: 'Osobní příjem na pobočce: ' + zakazka.popis_pozadavku
      });
    }

    var lzeStanovit = Boolean(payload.lze_stanovit_cenu);
    var cleanIntakeLabor = lzeStanovit ? sanitizeLaborList(payload.odhad_prace) : [];
    var cleanIntakeMats = lzeStanovit ? sanitizeMaterialsList(db, payload.materialy) : [];
    if (lzeStanovit && cleanIntakeLabor.length === 0 && cleanIntakeMats.length === 0) {
      throw new Error('Pokud lze cenu stanovit ihned, zadejte alespoň jeden platný plánovaný úkon nebo díl pro výpočet nabídky.');
    }

    zakazka.klice_prevzaty = true;
    zakazka.vozidlo_prevzato = true;
    zakazka.lze_stanovit_cenu = lzeStanovit;

    addLog(db, zakazka, {
      role: ROLES.PRIJIMACI_TECHNIK,
      typ_kroku: 'Manual Task',
      bpmn_id: 'Activity_0ttlj8d / Activity_0kjbbuz',
      akce: 'Převzít klíče od vozidla a převzít vozidlo',
      detail: 'Klíče i vozidlo fyzicky převzaty od zákazníka ' + getCustomerDisplayName(db, zakazka.id_zakaznika) + '.',
      predchozi_krok: 'CEKA_NA_PRIJEM',
      novy_krok: 'CEKA_NA_PRIJEM'
    });

    if (!lzeStanovit) {
      zakazka.workflow_krok = 'CEKA_NA_DIAGNOSTIKU_VSTUPNI';
      addLog(db, zakazka, {
        role: ROLES.PRIJIMACI_TECHNIK,
        typ_kroku: 'User Task',
        bpmn_id: 'Activity_03r4uhv',
        akce: 'Založit zakázku v IS',
        detail: 'Brána „Lze stanovit cenu?“ → Ne. Zakázka předána mechanikovi ke vstupní diagnostice.',
        predchozi_krok: 'CEKA_NA_PRIJEM',
        novy_krok: 'CEKA_NA_DIAGNOSTIKU_VSTUPNI'
      });
    } else {
      zakazka.odhad_prace = cleanIntakeLabor;
      for (var i = 0; i < cleanIntakeMats.length; i++) {
        var cm = cleanIntakeMats[i];
        db.polozky_materialu.push({
          id_polozky: AutoServis.Data.nextId('POL', db.polozky_materialu, 'id_polozky'),
          id_zakazky: zakazka.id_zakazky,
          id_materialu: cm.matCard.id_materialu,
          pozadovane_mnozstvi: cm.qty,
          jednotkova_cena: cm.matCard.jednotkova_cena,
          stav: 'Požadováno',
          vlna: 1
        });
      }

      addLog(db, zakazka, {
        role: ROLES.PRIJIMACI_TECHNIK,
        typ_kroku: 'User Task',
        bpmn_id: 'Activity_03r4uhv',
        akce: 'Založit zakázku v IS',
        detail: 'Brána „Lze stanovit cenu?“ → Ano. Podklady předány IS ke kalkulaci cenové nabídky.',
        predchozi_krok: 'CEKA_NA_PRIJEM',
        novy_krok: 'CEKA_NA_PRIJEM'
      });

      serviceCreatePriceQuote(db, zakazka);
    }

    AutoServis.Data.saveDB(db);
    return zakazka;
  }

  /**
   * Mechanik: Provést vstupní diagnostiku, zapsat výsledek a potřebný materiál do IS
   * (Activity_1v1c20c -> Activity_0u2qea7 -> Activity_05wce3d -> Activity_0nn04v7)
   */
  function mechanicSubmitInitialDiagnostics(db, activeRole, idZakazky, payload) {
    assertRole(activeRole, ROLES.MECHANIK);
    var zakazka = getOrderById(db, idZakazky);
    if (!zakazka) throw new Error('Zakázka nenalezena.');
    assertStep(zakazka, 'CEKA_NA_DIAGNOSTIKU_VSTUPNI');

    if (!payload.vysledek_popis || !String(payload.vysledek_popis).trim()) {
      throw new Error('Zadejte výsledek vstupní diagnostiky.');
    }
    var labor = sanitizeLaborList(payload.odhad_prace);
    var mats = sanitizeMaterialsList(db, payload.materialy);
    if (labor.length === 0 && mats.length === 0) {
      throw new Error('Zadejte alespoň odhadovaný servisní úkon nebo potřebný materiál pro sestavení nabídky.');
    }

    addLog(db, zakazka, {
      role: ROLES.MECHANIK,
      typ_kroku: 'Manual Task',
      bpmn_id: 'Activity_1v1c20c',
      akce: 'Provést diagnostiku vozidla',
      detail: 'Mechanik provedl vstupní prohlídku a diagnostiku vozidla.',
      predchozi_krok: 'CEKA_NA_DIAGNOSTIKU_VSTUPNI',
      novy_krok: 'CEKA_NA_DIAGNOSTIKU_VSTUPNI'
    });

    var diag = {
      id_diagnostiky: AutoServis.Data.nextId('DIAG', db.diagnostiky, 'id_diagnostiky'),
      id_zakazky: zakazka.id_zakazky,
      id_mechanika: ROLE_USERS[ROLES.MECHANIK],
      typ: 'Vstupní',
      datum_cas: new Date().toISOString(),
      vysledek_popis: String(payload.vysledek_popis).trim(),
      je_vozidlo_funkcni: false
    };
    db.diagnostiky.push(diag);

    addLog(db, zakazka, {
      role: ROLES.MECHANIK,
      typ_kroku: 'User Task',
      bpmn_id: 'Activity_0u2qea7',
      akce: 'Zaznamenat výsledek diagnostiky do IS',
      detail: diag.vysledek_popis,
      predchozi_krok: 'CEKA_NA_DIAGNOSTIKU_VSTUPNI',
      novy_krok: 'CEKA_NA_DIAGNOSTIKU_VSTUPNI'
    });

    zakazka.odhad_prace = labor;
    var matNotes = [];
    for (var i = 0; i < mats.length; i++) {
      var m = mats[i];
      db.polozky_materialu.push({
        id_polozky: AutoServis.Data.nextId('POL', db.polozky_materialu, 'id_polozky'),
        id_zakazky: zakazka.id_zakazky,
        id_materialu: m.matCard.id_materialu,
        pozadovane_mnozstvi: m.qty,
        jednotkova_cena: m.matCard.jednotkova_cena,
        stav: 'Požadováno',
        vlna: 1
      });
      matNotes.push(m.matCard.kod_dilu + ' (' + m.matCard.nazev + ') × ' + m.qty + ' ks');
    }

    addLog(db, zakazka, {
      role: ROLES.MECHANIK,
      typ_kroku: 'User Task',
      bpmn_id: 'Activity_05wce3d',
      akce: 'Zaznamenat potřebný servisní materiál do IS',
      detail: matNotes.length > 0 ? 'Potřebné díly: ' + matNotes.join(', ') + '.' : 'Oprava bez potřeby náhradních dílů ze skladu.',
      predchozi_krok: 'CEKA_NA_DIAGNOSTIKU_VSTUPNI',
      novy_krok: 'CEKA_NA_DIAGNOSTIKU_VSTUPNI'
    });

    serviceCreatePriceQuote(db, zakazka);
    AutoServis.Data.saveDB(db);
    return zakazka;
  }

  /**
   * Přijímací technik: Sdělit cenovou nabídku (Activity_176vrdb)
   */
  function technicianSendOffer(db, activeRole, idZakazky) {
    assertRole(activeRole, ROLES.PRIJIMACI_TECHNIK);
    var zakazka = getOrderById(db, idZakazky);
    if (!zakazka) throw new Error('Zakázka nenalezena.');
    assertStep(zakazka, 'PRIPRAVENA_NABIDKA');

    zakazka.workflow_krok = 'CEKA_NA_SCHVALENI_NABIDKY';

    addMessage(db, zakazka, {
      odesilatel: ROLES.PRIJIMACI_TECHNIK,
      prijemce: ROLES.ZAKAZNIK,
      nazev_toku: 'Informace o výši ceny',
      obsah:
        'Cenová nabídka pro zakázku ' +
        zakazka.cislo_zakazky +
        ' je ' +
        AutoServis.Data.formatCZK(zakazka.odhadovana_cena) +
        ' s DPH. Prosíme o potvrzení nebo odmítnutí nabídky.'
    });

    addLog(db, zakazka, {
      role: ROLES.PRIJIMACI_TECHNIK,
      typ_kroku: 'Send Task',
      bpmn_id: 'Activity_176vrdb',
      akce: 'Sdělit cenovou nabídku',
      detail:
        'Nabídka ' +
        AutoServis.Data.formatCZK(zakazka.odhadovana_cena) +
        ' s DPH odeslána zákazníkovi ' +
        getCustomerDisplayName(db, zakazka.id_zakaznika) +
        '.',
      predchozi_krok: 'PRIPRAVENA_NABIDKA',
      novy_krok: 'CEKA_NA_SCHVALENI_NABIDKY'
    });

    AutoServis.Data.saveDB(db);
    return zakazka;
  }

  /**
   * Zákazník: Přijmout nebo odmítnout cenovou nabídku (Activity_04gh7p5 / Activity_0fvlvni)
   */
  function customerDecideOffer(db, activeRole, idZakazky, accepted) {
    assertRole(activeRole, ROLES.ZAKAZNIK);
    var zakazka = getOrderById(db, idZakazky);
    if (!zakazka) throw new Error('Zakázka nenalezena.');
    assertStep(zakazka, 'CEKA_NA_SCHVALENI_NABIDKY');

    var custName = getCustomerDisplayName(db, zakazka.id_zakaznika);

    if (accepted) {
      zakazka.workflow_krok = 'NABIDKA_SCHVALENA';
      addMessage(db, zakazka, {
        odesilatel: ROLES.ZAKAZNIK,
        prijemce: ROLES.PRIJIMACI_TECHNIK,
        nazev_toku: 'Rozhodnutí o nabídce',
        obsah: 'Zákazník ' + custName + ' přijal cenovou nabídku ' + AutoServis.Data.formatCZK(zakazka.odhadovana_cena) + '.'
      });
      addLog(db, zakazka, {
        role: ROLES.ZAKAZNIK,
        uzivatel: custName,
        typ_kroku: 'Send Task',
        bpmn_id: 'Activity_04gh7p5',
        akce: 'Přijmout cenovou nabídku',
        detail: 'Zákazník souhlasí s navrženou cenou ' + AutoServis.Data.formatCZK(zakazka.odhadovana_cena) + ' s DPH.',
        predchozi_krok: 'CEKA_NA_SCHVALENI_NABIDKY',
        novy_krok: 'NABIDKA_SCHVALENA'
      });
    } else {
      zakazka.workflow_krok = 'NABIDKA_ODMITNUTA';
      addMessage(db, zakazka, {
        odesilatel: ROLES.ZAKAZNIK,
        prijemce: ROLES.PRIJIMACI_TECHNIK,
        nazev_toku: 'Rozhodnutí o nabídce',
        obsah: 'Zákazník ' + custName + ' odmítl cenovou nabídku ' + AutoServis.Data.formatCZK(zakazka.odhadovana_cena) + '.'
      });
      addLog(db, zakazka, {
        role: ROLES.ZAKAZNIK,
        uzivatel: custName,
        typ_kroku: 'Send Task',
        bpmn_id: 'Activity_0fvlvni',
        akce: 'Odmítnout cenovou nabídku',
        detail: 'Zákazník nesouhlasí s cenovou nabídkou. Zakázka čeká na zrušení přijímacím technikem.',
        predchozi_krok: 'CEKA_NA_SCHVALENI_NABIDKY',
        novy_krok: 'NABIDKA_ODMITNUTA'
      });
    }

    AutoServis.Data.saveDB(db);
    return zakazka;
  }

  /**
   * Přijímací technik: Zrušit zakázku v IS (Activity_1ih2j2h)
   */
  function technicianCancelOrder(db, activeRole, idZakazky) {
    assertRole(activeRole, ROLES.PRIJIMACI_TECHNIK);
    var zakazka = getOrderById(db, idZakazky);
    if (!zakazka) throw new Error('Zakázka nenalezena.');
    assertStep(zakazka, 'NABIDKA_ODMITNUTA');

    zakazka.stav = 'Zrušená';
    zakazka.datum_uzavreni = new Date().toISOString();
    zakazka.workflow_krok = 'VRACENI_PO_ODMITNUTI';

    // Označení případných neaktivovaných položek materiálu jako zrušené (bez rezervace skladu)
    var items = getOrderMaterials(db, zakazka.id_zakazky, 'Požadováno');
    for (var i = 0; i < items.length; i++) {
      items[i].stav = 'Zrušeno';
    }

    addLog(db, zakazka, {
      role: ROLES.PRIJIMACI_TECHNIK,
      typ_kroku: 'User Task',
      bpmn_id: 'Activity_1ih2j2h',
      akce: 'Zrušit zakázku v IS',
      detail: 'Stav zakázky nastaven na „Zrušená“ bez rezervace skladových zásob.',
      predchozi_krok: 'NABIDKA_ODMITNUTA',
      novy_krok: 'VRACENI_PO_ODMITNUTI'
    });

    AutoServis.Data.saveDB(db);
    return zakazka;
  }

  /**
   * Přijímací technik: Vrátit klíče a vozidlo po zrušení zakázky (Activity_1ta2xbw -> Activity_18ouj10 -> Event_134z9ss)
   */
  function technicianReturnAfterCancel(db, activeRole, idZakazky, confirmKeys, confirmVehicle) {
    assertRole(activeRole, ROLES.PRIJIMACI_TECHNIK);
    var zakazka = getOrderById(db, idZakazky);
    if (!zakazka) throw new Error('Zakázka nenalezena.');
    assertStep(zakazka, 'VRACENI_PO_ODMITNUTI');

    if (!confirmKeys || !confirmVehicle) {
      throw new Error('Potvrďte vrácení klíčů i vrácení vozidla zákazníkovi.');
    }

    zakazka.klice_vraceny = true;
    zakazka.vozidlo_vraceno = true;
    zakazka.workflow_krok = 'UKONCENO_ODMITNUTIM';

    addMessage(db, zakazka, {
      odesilatel: ROLES.PRIJIMACI_TECHNIK,
      prijemce: ROLES.ZAKAZNIK,
      nazev_toku: 'Klíče a Vozidlo',
      obsah: 'Klíče a vozidlo ze zrušené zakázky ' + zakazka.cislo_zakazky + ' byly vráceny zákazníkovi.'
    });

    addLog(db, zakazka, {
      role: ROLES.PRIJIMACI_TECHNIK,
      typ_kroku: 'Manual Task',
      bpmn_id: 'Activity_1ta2xbw / Activity_18ouj10',
      akce: 'Vrátit klíče a vrátit vozidlo',
      detail: 'Klíče a vozidlo předány zpět zákazníkovi. Konec procesu: Zákazník odmítl výši ceny za servis.',
      predchozi_krok: 'VRACENI_PO_ODMITNUTI',
      novy_krok: 'UKONCENO_ODMITNUTIM'
    });

    AutoServis.Data.saveDB(db);
    return zakazka;
  }

  /**
   * Přijímací technik: Označit zakázku v IS jako aktivní (Activity_199g9bz) + spuštění kontroly materiálu
   */
  function technicianActivateOrder(db, activeRole, idZakazky) {
    assertRole(activeRole, ROLES.PRIJIMACI_TECHNIK);
    var zakazka = getOrderById(db, idZakazky);
    if (!zakazka) throw new Error('Zakázka nenalezena.');
    assertStep(zakazka, 'NABIDKA_SCHVALENA');

    zakazka.stav = 'Aktivní';

    addLog(db, zakazka, {
      role: ROLES.PRIJIMACI_TECHNIK,
      typ_kroku: 'User Task',
      bpmn_id: 'Activity_199g9bz',
      akce: 'Označit zakázku v IS jako aktivní',
      detail: 'Stav zakázky změněn z „Nová“ na „Aktivní“.',
      predchozi_krok: 'NABIDKA_SCHVALENA',
      novy_krok: 'NABIDKA_SCHVALENA'
    });

    runMaterialRouting(db, zakazka);
    AutoServis.Data.saveDB(db);
    return zakazka;
  }

  /**
   * Skladník: Simulace doručení zásilky od dodavatele (Event_0voof2q)
   */
  function stockSimulateDelivery(db, activeRole, idZakazky, idObjednavky) {
    assertRole(activeRole, ROLES.SKLADNIK);
    var zakazka = getOrderById(db, idZakazky);
    if (!zakazka) throw new Error('Zakázka nenalezena.');
    assertStep(zakazka, ['CEKA_NA_DODANI_MATERIALU', 'MATERIAL_DORUCEN_K_NASKLADNENI']);

    var orders = getOrderSupplierOrders(db, idZakazky, 'Odesláno');
    var updated = [];

    for (var i = 0; i < orders.length; i++) {
      var o = orders[i];
      if (!idObjednavky || o.id_objednavky === idObjednavky) {
        if (!o.doruceno) {
          o.doruceno = true;
          o.datum_doruceni = new Date().toISOString();
          updated.push(o.id_objednavky);
        }
      }
    }

    if (updated.length === 0) {
      throw new Error('Žádná nedoručená objednávka nebyla nalezena.');
    }

    var allDelivered = true;
    for (var j = 0; j < orders.length; j++) {
      if (!orders[j].doruceno) {
        allDelivered = false;
        break;
      }
    }

    var prev = zakazka.workflow_krok;
    if (allDelivered) {
      zakazka.workflow_krok = 'MATERIAL_DORUCEN_K_NASKLADNENI';
    }

    addLog(db, zakazka, {
      role: ROLES.SKLADNIK,
      typ_kroku: 'Intermediate Catch Event',
      bpmn_id: 'Event_0voof2q',
      akce: 'Simulace doručení zásilky od dodavatele',
      detail: 'Dodavatel doručil zásilku k objednávce: ' + updated.join(', ') + '.',
      predchozi_krok: prev,
      novy_krok: zakazka.workflow_krok
    });

    AutoServis.Data.saveDB(db);
    return zakazka;
  }

  /**
   * Skladník: Převzít materiál od dodavatele, naskladnit a zapsat do IS
   * (Activity_1kyxj7j -> Activity_181a33l -> Activity_1cj9t0b -> Activity_0gc4vb2)
   */
  function stockReceiveAndStore(db, activeRole, idZakazky, idObjednavky) {
    assertRole(activeRole, ROLES.SKLADNIK);
    var zakazka = getOrderById(db, idZakazky);
    if (!zakazka) throw new Error('Zakázka nenalezena.');
    assertStep(zakazka, ['CEKA_NA_DODANI_MATERIALU', 'MATERIAL_DORUCEN_K_NASKLADNENI']);

    var pendingOrders = getOrderSupplierOrders(db, idZakazky, 'Odesláno');
    var targetOrders = [];
    for (var i = 0; i < pendingOrders.length; i++) {
      var o = pendingOrders[i];
      if (!idObjednavky || o.id_objednavky === idObjednavky) {
        if (!o.doruceno) {
          throw new Error('Zásilka ' + o.id_objednavky + ' ještě nebyla doručena. Nejprve simulujte doručení.');
        }
        targetOrders.push(o);
      }
    }

    if (targetOrders.length === 0) {
      throw new Error('Nebyla nalezena žádná doručená zásilka k naskladnění.');
    }

    var stockedNotes = [];
    for (var k = 0; k < targetOrders.length; k++) {
      var ord = targetOrders[k];
      var mat = AutoServis.Data.findById(db.servisni_material, 'id_materialu', ord.id_materialu);
      if (mat) {
        mat.mnozstvi_skladem = (Number(mat.mnozstvi_skladem) || 0) + Number(ord.mnozstvi);
        stockedNotes.push(mat.kod_dilu + ' +' + ord.mnozstvi + ' ks (nově skladem ' + mat.mnozstvi_skladem + ' ks)');
      }
      ord.stav = 'Dodáno';
      ord.datum_naskladneni = new Date().toISOString();
    }

    addLog(db, zakazka, {
      role: ROLES.SKLADNIK,
      typ_kroku: 'Manual Task',
      bpmn_id: 'Activity_1kyxj7j / Activity_181a33l',
      akce: 'Převzít materiál od dodavatele a naskladnit materiál',
      detail: 'Fyzicky převzato a uloženo na skladové pozice: ' + stockedNotes.join(', ') + '.',
      predchozi_krok: zakazka.workflow_krok,
      novy_krok: zakazka.workflow_krok
    });

    addLog(db, zakazka, {
      role: ROLES.SKLADNIK,
      typ_kroku: 'User Task',
      bpmn_id: 'Activity_1cj9t0b',
      akce: 'Zapsat informaci o naskladnění do IS',
      detail: 'Navýšeny skladové karty v IS: ' + stockedNotes.join(', ') + '.',
      predchozi_krok: zakazka.workflow_krok,
      novy_krok: zakazka.workflow_krok
    });

    var remainingOpen = getOrderSupplierOrders(db, idZakazky, 'Odesláno');
    if (remainingOpen.length === 0) {
      // Ověříme, zda nyní lze vše rezervovat
      var pendingItems = getOrderMaterials(db, zakazka.id_zakazky, 'Požadováno');
      var neededByMat = {};
      for (var p = 0; p < pendingItems.length; p++) {
        neededByMat[pendingItems[p].id_materialu] =
          (neededByMat[pendingItems[p].id_materialu] || 0) + Number(pendingItems[p].pozadovane_mnozstvi);
      }
      var allEnough = true;
      var keys = Object.keys(neededByMat);
      for (var idx = 0; idx < keys.length; idx++) {
        var matCheck = AutoServis.Data.findById(db.servisni_material, 'id_materialu', keys[idx]);
        if (AutoServis.Data.getFreeStock(matCheck) < neededByMat[keys[idx]]) {
          allEnough = false;
          break;
        }
      }
      if (allEnough) {
        serviceReserveMaterial(db, zakazka, 'Po naskladnění jsou všechny položky dostupné. ');
      } else {
        runMaterialRouting(db, zakazka);
      }
    }

    AutoServis.Data.saveDB(db);
    return zakazka;
  }

  /**
   * Mechanik: Vyžádat vydání servisního materiálu (Activity_1g2fo5l)
   */
  function mechanicRequestMaterialIssue(db, activeRole, idZakazky) {
    assertRole(activeRole, ROLES.MECHANIK);
    var zakazka = getOrderById(db, idZakazky);
    if (!zakazka) throw new Error('Zakázka nenalezena.');
    assertStep(zakazka, 'MATERIAL_REZERVOVAN');

    zakazka.workflow_krok = 'CEKA_NA_VYDEJ_MATERIALU';

    addLog(db, zakazka, {
      role: ROLES.MECHANIK,
      typ_kroku: 'Manual Task',
      bpmn_id: 'Activity_1g2fo5l',
      akce: 'Vyžádat vydání servisního materiálu',
      detail: 'Mechanik požádal skladníka o fyzické vydání rezervovaných dílů pro zakázku.',
      predchozi_krok: 'MATERIAL_REZERVOVAN',
      novy_krok: 'CEKA_NA_VYDEJ_MATERIALU'
    });

    AutoServis.Data.saveDB(db);
    return zakazka;
  }

  /**
   * Skladník: Vydat materiál a odepsat materiál z IS (Activity_1b6dum9 -> Activity_0k4o5iu)
   */
  function stockIssueAndWriteOff(db, activeRole, idZakazky) {
    assertRole(activeRole, ROLES.SKLADNIK);
    var zakazka = getOrderById(db, idZakazky);
    if (!zakazka) throw new Error('Zakázka nenalezena.');
    assertStep(zakazka, 'CEKA_NA_VYDEJ_MATERIALU');

    var reservedItems = getOrderMaterials(db, zakazka.id_zakazky, 'Rezervováno');
    if (reservedItems.length === 0) {
      throw new Error('U zakázky nejsou žádné rezervované položky k výdeji.');
    }

    var notes = [];
    for (var i = 0; i < reservedItems.length; i++) {
      var item = reservedItems[i];
      var mat = AutoServis.Data.findById(db.servisni_material, 'id_materialu', item.id_materialu);
      var qty = Number(item.pozadovane_mnozstvi);
      if (mat) {
        if (mat.mnozstvi_skladem < qty) {
          throw new Error('Nedostatečný fyzický stav na skladu u položky ' + mat.kod_dilu + '.');
        }
        mat.mnozstvi_skladem = Math.max(0, Number(mat.mnozstvi_skladem) - qty);
        mat.mnozstvi_rezervovane = Math.max(0, Number(mat.mnozstvi_rezervovane) - qty);
        notes.push(mat.kod_dilu + ' × ' + qty + ' ks (zbývá skladem ' + mat.mnozstvi_skladem + ' ks)');
      }
      item.stav = 'Odepsáno';
    }

    zakazka.workflow_krok = 'PRIPRAVENO_K_SERVISU';

    addLog(db, zakazka, {
      role: ROLES.SKLADNIK,
      typ_kroku: 'Manual Task',
      bpmn_id: 'Activity_1b6dum9',
      akce: 'Vydat materiál',
      detail: 'Materiál fyzicky vydán mechanikovi: ' + notes.join(', ') + '.',
      predchozi_krok: 'CEKA_NA_VYDEJ_MATERIALU',
      novy_krok: 'CEKA_NA_VYDEJ_MATERIALU'
    });

    addLog(db, zakazka, {
      role: ROLES.SKLADNIK,
      typ_kroku: 'User Task',
      bpmn_id: 'Activity_0k4o5iu',
      akce: 'Odepsat materiál z IS',
      detail: 'Materiál odepsán ze skladové evidence na zakázku ' + zakazka.cislo_zakazky + ': ' + notes.join(', ') + '.',
      predchozi_krok: 'CEKA_NA_VYDEJ_MATERIALU',
      novy_krok: 'PRIPRAVENO_K_SERVISU'
    });

    AutoServis.Data.saveDB(db);
    return zakazka;
  }

  /**
   * Mechanik: Servisovat vozidlo a zapsat provedené úkony do IS (Activity_0m4pre4 -> Activity_1n80wq8)
   */
  function mechanicRecordServiceOperations(db, activeRole, idZakazky, operations) {
    assertRole(activeRole, ROLES.MECHANIK);
    var zakazka = getOrderById(db, idZakazky);
    if (!zakazka) throw new Error('Zakázka nenalezena.');
    assertStep(zakazka, 'PRIPRAVENO_K_SERVISU');

    if (!Array.isArray(operations) || operations.length === 0) {
      throw new Error('Zapište alespoň jeden provedený servisní úkon.');
    }

    var savedNames = [];
    for (var i = 0; i < operations.length; i++) {
      var op = operations[i];
      var hodiny = Number(op.odpracovane_hodiny);
      var sazba = Number(op.hodinova_sazba);
      if (!op.nazev_ukonu || !String(op.nazev_ukonu).trim() || isNaN(hodiny) || hodiny <= 0 || isNaN(sazba) || sazba < 0) {
        throw new Error('Každý servisní úkon musí mít název, kladný počet hodin a platnou sazbu.');
      }
      var celkem = AutoServis.Data.round2(hodiny * sazba);
      db.servisni_ukony.push({
        id_ukonu: AutoServis.Data.nextId('UKON', db.servisni_ukony, 'id_ukonu'),
        id_zakazky: zakazka.id_zakazky,
        id_mechanika: ROLE_USERS[ROLES.MECHANIK],
        nazev_ukonu: String(op.nazev_ukonu).trim(),
        popis: String(op.popis || '').trim(),
        odpracovane_hodiny: hodiny,
        hodinova_sazba: sazba,
        cena_celkem: celkem
      });
      savedNames.push(op.nazev_ukonu + ' (' + hodiny + ' hod × ' + sazba + ' Kč)');
    }

    zakazka.workflow_krok = 'CEKA_NA_VYSTUPNI_DIAGNOSTIKU';

    addLog(db, zakazka, {
      role: ROLES.MECHANIK,
      typ_kroku: 'Manual Task',
      bpmn_id: 'Activity_0m4pre4',
      akce: 'Servisovat vozidlo',
      detail: 'Mechanik provedl servisní zásah na vozidle.',
      predchozi_krok: 'PRIPRAVENO_K_SERVISU',
      novy_krok: 'PRIPRAVENO_K_SERVISU'
    });

    addLog(db, zakazka, {
      role: ROLES.MECHANIK,
      typ_kroku: 'User Task',
      bpmn_id: 'Activity_1n80wq8',
      akce: 'Zapsat provedené úkony do IS',
      detail: 'Zapsáno: ' + savedNames.join('; ') + '.',
      predchozi_krok: 'PRIPRAVENO_K_SERVISU',
      novy_krok: 'CEKA_NA_VYSTUPNI_DIAGNOSTIKU'
    });

    AutoServis.Data.saveDB(db);
    return zakazka;
  }

  /**
   * Mechanik: Provést výstupní diagnostiku a rozhodnout bránu Gateway_0llms9d (Je vozidlo funkční?)
   * (Activity_19ybyfj -> Activity_06m34ap -> Gateway_0llms9d)
   */
  function mechanicSubmitOutputDiagnostics(db, activeRole, idZakazky, payload) {
    assertRole(activeRole, ROLES.MECHANIK);
    var zakazka = getOrderById(db, idZakazky);
    if (!zakazka) throw new Error('Zakázka nenalezena.');
    assertStep(zakazka, 'CEKA_NA_VYSTUPNI_DIAGNOSTIKU');

    if (!payload.vysledek_popis || !String(payload.vysledek_popis).trim()) {
      throw new Error('Vyplňte výsledek výstupní diagnostiky.');
    }

    var isFunctional = Boolean(payload.je_vozidlo_funkcni);

    addLog(db, zakazka, {
      role: ROLES.MECHANIK,
      typ_kroku: 'Manual Task',
      bpmn_id: 'Activity_19ybyfj',
      akce: 'Provést diagnostiku',
      detail: 'Mechanik provedl výstupní kontrolní diagnostiku funkčnosti vozidla.',
      predchozi_krok: 'CEKA_NA_VYSTUPNI_DIAGNOSTIKU',
      novy_krok: 'CEKA_NA_VYSTUPNI_DIAGNOSTIKU'
    });

    var diag = {
      id_diagnostiky: AutoServis.Data.nextId('DIAG', db.diagnostiky, 'id_diagnostiky'),
      id_zakazky: zakazka.id_zakazky,
      id_mechanika: ROLE_USERS[ROLES.MECHANIK],
      typ: 'Výstupní',
      datum_cas: new Date().toISOString(),
      vysledek_popis: String(payload.vysledek_popis).trim(),
      je_vozidlo_funkcni: isFunctional
    };
    db.diagnostiky.push(diag);

    addLog(db, zakazka, {
      role: ROLES.MECHANIK,
      typ_kroku: 'User Task',
      bpmn_id: 'Activity_06m34ap',
      akce: 'Zaznamenat výsledek diagnostiky do IS',
      detail: diag.vysledek_popis + ' | Brána „Je vozidlo funkční?“ → ' + (isFunctional ? 'Ano' : 'Ne') + '.',
      predchozi_krok: 'CEKA_NA_VYSTUPNI_DIAGNOSTIKU',
      novy_krok: 'CEKA_NA_VYSTUPNI_DIAGNOSTIKU'
    });

    if (isFunctional) {
      serviceCloseOrderAndRequestPayment(db, zakazka);
    } else {
      zakazka.workflow_krok = 'CEKA_NA_DODATECNY_MATERIAL';
      addLog(db, zakazka, {
        role: ROLES.MECHANIK,
        typ_kroku: 'Gateway',
        bpmn_id: 'Gateway_0llms9d',
        akce: 'Brána „Je vozidlo funkční?“ → Ne',
        detail: 'Zjištěna další závada. Mechanik musí zapsat dodatečný servisní materiál do IS.',
        predchozi_krok: 'CEKA_NA_VYSTUPNI_DIAGNOSTIKU',
        novy_krok: 'CEKA_NA_DODATECNY_MATERIAL'
      });
    }

    AutoServis.Data.saveDB(db);
    return zakazka;
  }

  /**
   * Mechanik: Zaznamenat dodatečný materiál po neúspěšné diagnostice (Activity_004lstx)
   * -> IS: Vypočítat navýšení ceny zakázky z IS (Activity_1r4ul2z) -> Sdělit navýšení ceny (Activity_16ahaff)
   */
  function mechanicRecordAdditionalMaterial(db, activeRole, idZakazky, payload) {
    assertRole(activeRole, ROLES.MECHANIK);
    var zakazka = getOrderById(db, idZakazky);
    if (!zakazka) throw new Error('Zakázka nenalezena.');
    assertStep(zakazka, 'CEKA_NA_DODATECNY_MATERIAL');

    var mats = sanitizeMaterialsList(db, payload.materialy);
    var extraLabor = sanitizeLaborList(payload.odhad_prace);
    if (mats.length === 0 && extraLabor.length === 0) {
      throw new Error('Zadejte alespoň jeden platný dodatečný díl nebo dodatečný odhad práce pro výpočet navýšení ceny.');
    }

    zakazka.smycka_navyseni = (Number(zakazka.smycka_navyseni) || 0) + 1;
    var vlna = zakazka.smycka_navyseni + 1;

    var matNet = 0;
    var newPolozkyIds = [];
    var matNotes = [];

    for (var i = 0; i < mats.length; i++) {
      var m = mats[i];
      var pol = {
        id_polozky: AutoServis.Data.nextId('POL', db.polozky_materialu, 'id_polozky'),
        id_zakazky: zakazka.id_zakazky,
        id_materialu: m.matCard.id_materialu,
        pozadovane_mnozstvi: m.qty,
        jednotkova_cena: m.matCard.jednotkova_cena,
        stav: 'Požadováno',
        vlna: vlna
      };
      db.polozky_materialu.push(pol);
      newPolozkyIds.push(pol.id_polozky);
      matNet += m.matCard.jednotkova_cena * m.qty;
      matNotes.push(m.matCard.kod_dilu + ' × ' + m.qty + ' ks');
    }

    var laborNet = 0;
    var laborNotes = [];
    for (var j = 0; j < extraLabor.length; j++) {
      var l = extraLabor[j];
      laborNet += Number(l.cena_celkem) || 0;
      laborNotes.push(l.nazev_ukonu + ' (' + l.odpracovane_hodiny + ' hod)');
    }

    addLog(db, zakazka, {
      role: ROLES.MECHANIK,
      typ_kroku: 'User Task',
      bpmn_id: 'Activity_004lstx',
      akce: 'Zaznamenat potřebný servisní materiál do IS (smyčka #' + zakazka.smycka_navyseni + ')',
      detail:
        (matNotes.length > 0 ? 'Dodatečný materiál: ' + matNotes.join(', ') + '. ' : '') +
        (laborNotes.length > 0 ? 'Odhad dodatečné práce: ' + laborNotes.join(', ') + '. ' : '') +
        (payload.duvod ? 'Důvod: ' + payload.duvod : ''),
      predchozi_krok: 'CEKA_NA_DODATECNY_MATERIAL',
      novy_krok: 'CEKA_NA_DODATECNY_MATERIAL'
    });

    // Activity_1r4ul2z: Vypočítat navýšení ceny zakázky z IS
    var delta = computeVatBreakdown(laborNet, matNet, db.dph_sazba);
    zakazka.pending_navyseni = {
      smycka: zakazka.smycka_navyseni,
      duvod: String(payload.duvod || 'Dodatečná závada zjištěná při výstupní diagnostice').trim(),
      polozky_ids: newPolozkyIds,
      odhad_prace: extraLabor,
      prace_bez_dph: delta.prace_bez_dph,
      material_bez_dph: delta.material_bez_dph,
      zaklad_bez_dph: delta.zaklad_bez_dph,
      dph_castka: delta.dph_castka,
      celkem_s_dph: delta.celkem_s_dph
    };

    zakazka.workflow_krok = 'CEKA_NA_SCHVALENI_NAVYSENI';

    addLog(db, zakazka, {
      role: ROLES.IS_SYSTEM,
      typ_kroku: 'Service Task',
      bpmn_id: 'Activity_1r4ul2z',
      akce: 'Vypočítat navýšení ceny zakázky z IS',
      detail:
        'Navýšení o ' +
        AutoServis.Data.formatCZK(delta.celkem_s_dph) +
        ' s DPH (práce ' +
        AutoServis.Data.formatCZK(delta.prace_bez_dph) +
        ' + materiál ' +
        AutoServis.Data.formatCZK(delta.material_bez_dph) +
        ' bez DPH). Další oprava pozastavena do rozhodnutí zákazníka.',
      predchozi_krok: 'CEKA_NA_DODATECNY_MATERIAL',
      novy_krok: 'CEKA_NA_SCHVALENI_NAVYSENI'
    });

    // Activity_16ahaff: Sdělit navýšení ceny
    addMessage(db, zakazka, {
      odesilatel: ROLES.IS_SYSTEM,
      prijemce: ROLES.ZAKAZNIK,
      nazev_toku: 'Informace o navýšení ceny',
      obsah:
        'U zakázky ' +
        zakazka.cislo_zakazky +
        ' byla při výstupní kontrole zjištěna dodatečná závada (' +
        zakazka.pending_navyseni.duvod +
        '). Navýšení ceny činí +' +
        AutoServis.Data.formatCZK(delta.celkem_s_dph) +
        ' s DPH. Odsouhlaste prosím pokračování opravy.'
    });

    addLog(db, zakazka, {
      role: ROLES.IS_SYSTEM,
      typ_kroku: 'Send Task',
      bpmn_id: 'Activity_16ahaff',
      akce: 'Sdělit navýšení ceny',
      detail: 'Zpráva o navýšení ceny (+' + AutoServis.Data.formatCZK(delta.celkem_s_dph) + ') odeslána zákazníkovi.',
      predchozi_krok: 'CEKA_NA_SCHVALENI_NAVYSENI',
      novy_krok: 'CEKA_NA_SCHVALENI_NAVYSENI'
    });

    AutoServis.Data.saveDB(db);
    return zakazka;
  }

  /**
   * Zákazník: Přijmout nebo odmítnout navýšení ceny (Activity_0onkg8x / Activity_0ze0nom)
   */
  function customerDecideIncrease(db, activeRole, idZakazky, accepted) {
    assertRole(activeRole, ROLES.ZAKAZNIK);
    var zakazka = getOrderById(db, idZakazky);
    if (!zakazka) throw new Error('Zakázka nenalezena.');
    assertStep(zakazka, 'CEKA_NA_SCHVALENI_NAVYSENI');

    var custName = getCustomerDisplayName(db, zakazka.id_zakaznika);
    var pending = zakazka.pending_navyseni || { celkem_s_dph: 0, odhad_prace: [], polozky_ids: [] };

    if (accepted) {
      zakazka.navyseni_ceny = AutoServis.Data.round2((Number(zakazka.navyseni_ceny) || 0) + (Number(pending.celkem_s_dph) || 0));
      if (Array.isArray(pending.odhad_prace)) {
        zakazka.odhad_prace = (zakazka.odhad_prace || []).concat(pending.odhad_prace);
      }
      zakazka.pending_navyseni = null;

      addMessage(db, zakazka, {
        odesilatel: ROLES.ZAKAZNIK,
        prijemce: ROLES.IS_SYSTEM,
        nazev_toku: 'Informace o rozhodnutí',
        obsah: 'Zákazník ' + custName + ' schválil navýšení ceny o +' + AutoServis.Data.formatCZK(pending.celkem_s_dph) + '.'
      });

      addLog(db, zakazka, {
        role: ROLES.ZAKAZNIK,
        uzivatel: custName,
        typ_kroku: 'Send Task',
        bpmn_id: 'Activity_0onkg8x',
        akce: 'Přijmout navýšení ceny',
        detail:
          'Zákazník schválil navýšení +' +
          AutoServis.Data.formatCZK(pending.celkem_s_dph) +
          ' (celkové schválené navýšení: ' +
          AutoServis.Data.formatCZK(zakazka.navyseni_ceny) +
          '). Návrat do smyčky zajištění materiálu a opravy.',
        predchozi_krok: 'CEKA_NA_SCHVALENI_NAVYSENI',
        novy_krok: 'CEKA_NA_SCHVALENI_NAVYSENI'
      });

      runMaterialRouting(db, zakazka);
    } else {
      // Stornování neodsouhlasených čekajících položek materiálu
      var pendingItems = getOrderMaterials(db, zakazka.id_zakazky, 'Požadováno');
      for (var i = 0; i < pendingItems.length; i++) {
        pendingItems[i].stav = 'Zrušeno';
      }
      zakazka.pending_navyseni = null;

      addMessage(db, zakazka, {
        odesilatel: ROLES.ZAKAZNIK,
        prijemce: ROLES.IS_SYSTEM,
        nazev_toku: 'Informace o rozhodnutí',
        obsah: 'Zákazník ' + custName + ' odmítl navýšení ceny. Požaduje vyúčtování dosud provedených prací.'
      });

      addLog(db, zakazka, {
        role: ROLES.ZAKAZNIK,
        uzivatel: custName,
        typ_kroku: 'Send Task',
        bpmn_id: 'Activity_0ze0nom',
        akce: 'Odmítnout navýšení ceny',
        detail: 'Zákazník odmítl navýšení ceny. Dodatečný materiál zrušen, přechod k vyúčtování dosud provedených prací.',
        predchozi_krok: 'CEKA_NA_SCHVALENI_NAVYSENI',
        novy_krok: 'CEKA_NA_SCHVALENI_NAVYSENI'
      });

      serviceCloseOrderAndRequestPayment(db, zakazka);
    }

    AutoServis.Data.saveDB(db);
    return zakazka;
  }

  /**
   * Zákazník: Volba způsobu platby a úhrada fakturou / volba hotovosti
   * (Activity_07nrw08 -> Event_0l8m7za -> Event_12al54s | Activity_18abu95 -> Event_19ontmj)
   */
  function customerProcessPayment(db, activeRole, idZakazky, method, simulateFailure) {
    assertRole(activeRole, ROLES.ZAKAZNIK);
    var zakazka = getOrderById(db, idZakazky);
    if (!zakazka) throw new Error('Zakázka nenalezena.');
    assertStep(zakazka, 'CEKA_NA_VOLBU_PLATBY');

    var platba = getOrderPayment(db, idZakazky);
    if (!platba) throw new Error('Platební záznam / faktura nebyla nalezena.');

    var custName = getCustomerDisplayName(db, zakazka.id_zakaznika);

    if (method === 'Faktura') {
      platba.zpusob_platby = 'Faktura';

      if (simulateFailure) {
        platba.posledni_chyba =
          'Bezhotovostní platba faktury ' +
          platba.cislo_faktury +
          ' nebyla potvrzena bankovní bránou (UC01 – A2). Opakujte úhradu nebo zvolte platbu hotově. Vozidlo nelze vydat.';
        addLog(db, zakazka, {
          role: ROLES.ZAKAZNIK,
          uzivatel: custName,
          typ_kroku: 'User Task',
          bpmn_id: 'Activity_07nrw08',
          akce: 'Nezdařená platba na fakturu (UC01 – A2)',
          detail: platba.posledni_chyba,
          predchozi_krok: 'CEKA_NA_VOLBU_PLATBY',
          novy_krok: 'CEKA_NA_VOLBU_PLATBY'
        });
        AutoServis.Data.saveDB(db);
        return { zakazka: zakazka, paymentFailed: true, message: platba.posledni_chyba };
      }

      platba.stav_platby = 'Zaplaceno';
      platba.datum_uhrady = new Date().toISOString();
      platba.posledni_chyba = null;
      zakazka.workflow_krok = 'ZAPLACENO_CEKA_NA_VYDEJ';

      addMessage(db, zakazka, {
        odesilatel: ROLES.ZAKAZNIK,
        prijemce: ROLES.IS_SYSTEM,
        nazev_toku: 'Platba fakturou',
        obsah:
          'Faktura ' +
          platba.cislo_faktury +
          ' ve výši ' +
          AutoServis.Data.formatCZK(platba.castka) +
          ' byla uhrazena bezhotovostně.'
      });

      addLog(db, zakazka, {
        role: ROLES.ZAKAZNIK,
        uzivatel: custName,
        typ_kroku: 'User Task',
        bpmn_id: 'Activity_07nrw08 / Event_0l8m7za',
        akce: 'Zaplatit na fakturu',
        detail: 'Zákazník uhradil fakturu ' + platba.cislo_faktury + ' (' + AutoServis.Data.formatCZK(platba.castka) + ').',
        predchozi_krok: 'CEKA_NA_VOLBU_PLATBY',
        novy_krok: 'CEKA_NA_VOLBU_PLATBY'
      });

      addLog(db, zakazka, {
        role: ROLES.IS_SYSTEM,
        typ_kroku: 'Intermediate Catch Event',
        bpmn_id: 'Event_12al54s',
        akce: 'Platba na fakturu přijata',
        detail: 'IS spároval platbu s fakturou ' + platba.cislo_faktury + ', stav platby: Zaplaceno. Vozidlo uvolněno k výdeji.',
        predchozi_krok: 'CEKA_NA_VOLBU_PLATBY',
        novy_krok: 'ZAPLACENO_CEKA_NA_VYDEJ'
      });

      AutoServis.Data.saveDB(db);
      return { zakazka: zakazka, paymentFailed: false };
    }

    if (method === 'Hotově') {
      platba.zpusob_platby = 'Hotově';
      platba.posledni_chyba = null;
      zakazka.workflow_krok = 'CEKA_NA_HOTOVOST_TECHNIKEM';

      addMessage(db, zakazka, {
        odesilatel: ROLES.ZAKAZNIK,
        prijemce: ROLES.PRIJIMACI_TECHNIK,
        nazev_toku: 'Platba hotově',
        obsah:
          'Zákazník ' +
          custName +
          ' zvolil platbu v hotovosti (' +
          AutoServis.Data.formatCZK(platba.castka) +
          ') u přijímacího technika.'
      });

      addLog(db, zakazka, {
        role: ROLES.ZAKAZNIK,
        uzivatel: custName,
        typ_kroku: 'Manual Task',
        bpmn_id: 'Activity_18abu95 / Event_19ontmj',
        akce: 'Zaplatit hotově (volba úhrady na pokladně)',
        detail: 'Částka ' + AutoServis.Data.formatCZK(platba.castka) + ' připravena k převzetí přijímacím technikem.',
        predchozi_krok: 'CEKA_NA_VOLBU_PLATBY',
        novy_krok: 'CEKA_NA_HOTOVOST_TECHNIKEM'
      });

      AutoServis.Data.saveDB(db);
      return { zakazka: zakazka, paymentFailed: false };
    }

    throw new Error('Neplatný způsob platby.');
  }

  /**
   * Přijímací technik: Potvrdit přijetí platby hotově (Event_1qpczas)
   */
  function technicianConfirmCashPayment(db, activeRole, idZakazky) {
    assertRole(activeRole, ROLES.PRIJIMACI_TECHNIK);
    var zakazka = getOrderById(db, idZakazky);
    if (!zakazka) throw new Error('Zakázka nenalezena.');
    assertStep(zakazka, 'CEKA_NA_HOTOVOST_TECHNIKEM');

    var platba = getOrderPayment(db, idZakazky);
    if (!platba || platba.zpusob_platby !== 'Hotově') {
      throw new Error('Zakázka nemá zvolenou platbu hotově.');
    }

    platba.stav_platby = 'Zaplaceno';
    platba.datum_uhrady = new Date().toISOString();
    zakazka.workflow_krok = 'ZAPLACENO_CEKA_NA_VYDEJ';

    addLog(db, zakazka, {
      role: ROLES.PRIJIMACI_TECHNIK,
      typ_kroku: 'Intermediate Catch Event',
      bpmn_id: 'Event_1qpczas',
      akce: 'Platba hotově přijata',
      detail: 'Přijímací technik potvrdil přijetí hotovosti ve výši ' + AutoServis.Data.formatCZK(platba.castka) + '. Stav platby: Zaplaceno.',
      predchozi_krok: 'CEKA_NA_HOTOVOST_TECHNIKEM',
      novy_krok: 'ZAPLACENO_CEKA_NA_VYDEJ'
    });

    AutoServis.Data.saveDB(db);
    return zakazka;
  }

  /**
   * Přijímací technik: Vrátit klíče a vozidlo po úhradě (Activity_0w93fyf -> Activity_13jasph -> Event_1lmc4jo)
   * Hlídá AK04: nesmí vydat vozidlo, dokud není stav_platby === 'Zaplaceno'.
   */
  function technicianHandoverCompletedOrder(db, activeRole, idZakazky, confirmKeys, confirmVehicle) {
    assertRole(activeRole, ROLES.PRIJIMACI_TECHNIK);
    var zakazka = getOrderById(db, idZakazky);
    if (!zakazka) throw new Error('Zakázka nenalezena.');
    assertStep(zakazka, 'ZAPLACENO_CEKA_NA_VYDEJ');

    var platba = getOrderPayment(db, idZakazky);
    if (!platba || platba.stav_platby !== 'Zaplaceno') {
      throw new Error('AK04: Zakázku nelze dokončit vydáním vozidla, dokud není zaevidována úhrada.');
    }

    if (!confirmKeys || !confirmVehicle) {
      throw new Error('Potvrďte vrácení klíčů i předání vozidla zákazníkovi.');
    }

    zakazka.klice_vraceny = true;
    zakazka.vozidlo_vraceno = true;
    zakazka.workflow_krok = 'VYDANO_ZAPLACENO';

    addMessage(db, zakazka, {
      odesilatel: ROLES.PRIJIMACI_TECHNIK,
      prijemce: ROLES.ZAKAZNIK,
      nazev_toku: 'Klíče a Vozidlo',
      obsah: 'Klíče a opravené vozidlo ze zakázky ' + zakazka.cislo_zakazky + ' byly předány zákazníkovi.'
    });

    addLog(db, zakazka, {
      role: ROLES.PRIJIMACI_TECHNIK,
      typ_kroku: 'Manual Task',
      bpmn_id: 'Activity_0w93fyf / Activity_13jasph',
      akce: 'Vrátit klíče a vrátit vozidlo',
      detail: 'Klíče i vozidlo vráceny zákazníkovi. Konečný stav: Zaplacené vozidlo vyzvednuto.',
      predchozi_krok: 'ZAPLACENO_CEKA_NA_VYDEJ',
      novy_krok: 'VYDANO_ZAPLACENO'
    });

    AutoServis.Data.saveDB(db);
    return zakazka;
  }

  /**
   * Pomocné oprávnění dle AK05 (mechanik ani skladník nesmí měnit fakturační údaje ani rušit zakázku)
   */
  function canEditBilling(activeRole) {
    return activeRole === ROLES.PRIJIMACI_TECHNIK;
  }

  function addCatalogMaterial(db, activeRole, payload) {
    if (activeRole !== ROLES.SKLADNIK && activeRole !== ROLES.PRIJIMACI_TECHNIK) {
      throw new Error('Přidávat skladové karty může pouze Skladník nebo Přijímací technik.');
    }
    if (!payload.kod_dilu || !payload.nazev) {
      throw new Error('Vyplňte kód dílu a název materiálu.');
    }
    var mat = {
      id_materialu: AutoServis.Data.nextId('MAT', db.servisni_material, 'id_materialu'),
      kod_dilu: String(payload.kod_dilu).trim().toUpperCase(),
      nazev: String(payload.nazev).trim(),
      mnozstvi_skladem: Math.max(0, Number(payload.mnozstvi_skladem) || 0),
      mnozstvi_rezervovane: 0,
      jednotkova_cena: Math.max(0, Number(payload.jednotkova_cena) || 0),
      id_dodavatele: payload.id_dodavatele || db.dodavatele[0].id_dodavatele
    };
    db.servisni_material.push(mat);
    addLog(db, null, {
      role: activeRole,
      typ_kroku: 'Správa skladu',
      bpmn_id: 'WMS',
      akce: 'Přidána nová skladová karta ' + mat.kod_dilu,
      detail: mat.nazev + ', skladem: ' + mat.mnozstvi_skladem + ' ks, cena: ' + AutoServis.Data.formatCZK(mat.jednotkova_cena) + ' bez DPH.',
      predchozi_krok: null,
      novy_krok: null
    });
    AutoServis.Data.saveDB(db);
    return mat;
  }

  function restockDirectMaterial(db, activeRole, idMaterialu, addQty) {
    if (activeRole !== ROLES.SKLADNIK) {
      throw new Error('Ruční příjem zásob na sklad může provést pouze Skladník.');
    }
    var qty = Number(addQty);
    if (isNaN(qty) || qty <= 0) {
      throw new Error('Zadejte kladné množství k naskladnění.');
    }
    var mat = AutoServis.Data.findById(db.servisni_material, 'id_materialu', idMaterialu);
    if (!mat) throw new Error('Skladová karta nenalezena.');
    mat.mnozstvi_skladem = (Number(mat.mnozstvi_skladem) || 0) + qty;
    addLog(db, null, {
      role: ROLES.SKLADNIK,
      typ_kroku: 'Správa skladu',
      bpmn_id: 'Activity_1cj9t0b',
      akce: 'Ruční naskladnění dílu ' + mat.kod_dilu,
      detail: 'Přidáno +' + qty + ' ks (aktuálně skladem ' + mat.mnozstvi_skladem + ' ks).',
      predchozi_krok: null,
      novy_krok: null
    });
    AutoServis.Data.saveDB(db);
    return mat;
  }

  function updateCustomerBilling(db, activeRole, idZakaznika, fakturacniUdaje) {
    if (!canEditBilling(activeRole)) {
      throw new Error('AK05: Role „' + activeRole + '“ nemá oprávnění měnit fakturační údaje zákazníka.');
    }
    var z = AutoServis.Data.findById(db.zakaznici, 'id_zakaznika', idZakaznika);
    if (!z) throw new Error('Zákazník nenalezen.');
    z.fakturacni_udaje = String(fakturacniUdaje || '').trim();
    addLog(db, null, {
      role: activeRole,
      typ_kroku: 'Správa fakturace',
      bpmn_id: 'AK05',
      akce: 'Úprava fakturačních údajů zákazníka ' + z.jmeno + ' ' + z.prijmeni,
      detail: 'Nové fakturační údaje: ' + (z.fakturacni_udaje || '—'),
      predchozi_krok: null,
      novy_krok: null
    });
    AutoServis.Data.saveDB(db);
    return z;
  }

  AutoServis.Workflow = {
    ROLES: ROLES,
    ROLE_USERS: ROLE_USERS,
    STEPPER_STAGES: STEPPER_STAGES,
    WORKFLOW_STEPS: WORKFLOW_STEPS,
    getStepMeta: getStepMeta,
    getOrderMaterials: getOrderMaterials,
    getOrderSupplierOrders: getOrderSupplierOrders,
    getOrderPayment: getOrderPayment,
    canEditBilling: canEditBilling,
    customerSubmitRequest: customerSubmitRequest,
    technicianIntakeOrder: technicianIntakeOrder,
    mechanicSubmitInitialDiagnostics: mechanicSubmitInitialDiagnostics,
    technicianSendOffer: technicianSendOffer,
    customerDecideOffer: customerDecideOffer,
    technicianCancelOrder: technicianCancelOrder,
    technicianReturnAfterCancel: technicianReturnAfterCancel,
    technicianActivateOrder: technicianActivateOrder,
    stockSimulateDelivery: stockSimulateDelivery,
    stockReceiveAndStore: stockReceiveAndStore,
    mechanicRequestMaterialIssue: mechanicRequestMaterialIssue,
    stockIssueAndWriteOff: stockIssueAndWriteOff,
    mechanicRecordServiceOperations: mechanicRecordServiceOperations,
    mechanicSubmitOutputDiagnostics: mechanicSubmitOutputDiagnostics,
    mechanicRecordAdditionalMaterial: mechanicRecordAdditionalMaterial,
    customerDecideIncrease: customerDecideIncrease,
    customerProcessPayment: customerProcessPayment,
    technicianConfirmCashPayment: technicianConfirmCashPayment,
    technicianHandoverCompletedOrder: technicianHandoverCompletedOrder,
    addCatalogMaterial: addCatalogMaterial,
    restockDirectMaterial: restockDirectMaterial,
    updateCustomerBilling: updateCustomerBilling
  };
})(window);
