/**
 * Datová vrstva a správa lokální databáze (localStorage) pro IS autoservisu.
 * Funguje 100% offline i pod protokolem file:// bez ES modulů a serveru.
 */
(function (global) {
  'use strict';

  var AutoServis = global.AutoServis || (global.AutoServis = {});

  var STORAGE_KEY = 'autoservis_is_db_v1';
  var SCHEMA_VERSION = 1;
  var DPH_SAZBA = 0.21;

  function pad2(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return (
      pad2(d.getDate()) + '.' +
      pad2(d.getMonth() + 1) + '.' +
      d.getFullYear() + ' ' +
      pad2(d.getHours()) + ':' +
      pad2(d.getMinutes()) + ':' +
      pad2(d.getSeconds())
    );
  }

  function formatDate(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1) + '.' + d.getFullYear();
  }

  function formatCZK(amount) {
    var num = Number(amount) || 0;
    return num.toLocaleString('cs-CZ', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }) + ' Kč';
  }

  function round2(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function nextId(prefix, list, field) {
    var max = 0;
    for (var i = 0; i < list.length; i++) {
      var val = String(list[i][field] || '');
      var m = val.match(/(\d+)$/);
      if (m) {
        var n = parseInt(m[1], 10);
        if (n > max) max = n;
      }
    }
    return prefix + '-' + String(max + 1).padStart(4, '0');
  }

  function nextOrderNumber(zakazky) {
    var year = new Date().getFullYear();
    var max = 0;
    for (var i = 0; i < zakazky.length; i++) {
      var m = String(zakazky[i].cislo_zakazky || '').match(/(\d+)$/);
      if (m) {
        var n = parseInt(m[1], 10);
        if (n > max) max = n;
      }
    }
    return 'ZAK-' + year + '-' + String(max + 1).padStart(3, '0');
  }

  function nextInvoiceNumber(platby) {
    var year = new Date().getFullYear();
    var max = 0;
    for (var i = 0; i < platby.length; i++) {
      var m = String(platby[i].cislo_faktury || '').match(/(\d+)$/);
      if (m) {
        var n = parseInt(m[1], 10);
        if (n > max) max = n;
      }
    }
    return 'FV-' + year + '-' + String(max + 1).padStart(4, '0');
  }

  function addDaysIso(isoBase, days) {
    var d = new Date(isoBase);
    d.setDate(d.getDate() + days);
    return d.toISOString();
  }

  function createSeedDatabase() {
    var now = Date.now();
    var t = function (minutesAgo) {
      return new Date(now - minutesAgo * 60000).toISOString();
    };

    var dodavatele = [
      {
        id_dodavatele: 'DOD-0001',
        nazev: 'AutoKelly B2B EDI',
        email: 'objednavky@autokelly-b2b.cz',
        dodaci_lhuta_dny: 1
      },
      {
        id_dodavatele: 'DOD-0002',
        nazev: 'Elit CZ Partner',
        email: 'edi@elit-partner.cz',
        dodaci_lhuta_dny: 2
      }
    ];

    var zakaznici = [
      {
        id_zakaznika: 'ZAKZ-0001',
        jmeno: 'Jan',
        prijmeni: 'Novák',
        telefon: '+420 602 111 222',
        email: 'jan.novak@email.cz',
        adresa: 'Budějovická 42, 140 00 Praha 4',
        fakturacni_udaje: 'Soukromá osoba (neplátce DPH)'
      },
      {
        id_zakaznika: 'ZAKZ-0002',
        jmeno: 'Petra',
        prijmeni: 'Svobodová',
        telefon: '+420 777 333 444',
        email: 'petra.svobodova@firma.cz',
        adresa: 'Koliště 19, 602 00 Brno',
        fakturacni_udaje: 'IČO: 04819283, DIČ: CZ04819283'
      },
      {
        id_zakaznika: 'ZAKZ-0003',
        jmeno: 'Tomáš',
        prijmeni: 'Dvořák',
        telefon: '+420 608 555 666',
        email: 'tomas.dvorak@post.cz',
        adresa: 'Václavská 12, 272 01 Kladno',
        fakturacni_udaje: 'Soukromá osoba (neplátce DPH)'
      },
      {
        id_zakaznika: 'ZAKZ-0004',
        jmeno: 'Marek',
        prijmeni: 'Horák',
        telefon: '+420 603 888 999',
        email: 'horak@autodoprava-horak.cz',
        adresa: 'Domažlická 105, 318 00 Plzeň',
        fakturacni_udaje: 'Autodoprava Horák s.r.o., IČO: 29104512, DIČ: CZ29104512'
      }
    ];

    var vozidla = [
      {
        id_vozidla: 'VOZ-0001',
        id_zakaznika: 'ZAKZ-0001',
        spz: '5A4 8921',
        vin: 'TMBJJ7NE4J0123456',
        znacka: 'Škoda',
        model: 'Octavia III 2.0 TDI',
        rok_vyroby: 2018,
        stav_tachometru: 142500
      },
      {
        id_vozidla: 'VOZ-0002',
        id_zakaznika: 'ZAKZ-0002',
        spz: '3B8 4410',
        vin: 'WVWZZZAUZHP098765',
        znacka: 'Volkswagen',
        model: 'Golf VII 1.4 TSI',
        rok_vyroby: 2017,
        stav_tachometru: 98300
      },
      {
        id_vozidla: 'VOZ-0003',
        id_zakaznika: 'ZAKZ-0003',
        spz: '2S9 7102',
        vin: 'TMAH251CAMJ654321',
        znacka: 'Hyundai',
        model: 'i30 1.5 DPI',
        rok_vyroby: 2021,
        stav_tachometru: 54120
      },
      {
        id_vozidla: 'VOZ-0004',
        id_zakaznika: 'ZAKZ-0004',
        spz: '4P2 1188',
        vin: 'WF0YXXTTGYKL77889',
        znacka: 'Ford',
        model: 'Transit Custom 2.0 TDCi',
        rok_vyroby: 2019,
        stav_tachometru: 189400
      },
      {
        id_vozidla: 'VOZ-0005',
        id_zakaznika: 'ZAKZ-0001',
        spz: '8A1 3055',
        vin: 'TMBEB6NJ8LZ334455',
        znacka: 'Škoda',
        model: 'Fabia III 1.0 TSI',
        rok_vyroby: 2020,
        stav_tachometru: 67800
      }
    ];

    var cenik_ukonu = [
      {
        id_ceniku: 'CEN-0001',
        kod: 'DIAG-VSTUP',
        nazev_ukonu: 'Počítačová diagnostika OBD-II a kontrola závad',
        vychozi_hodiny: 0.5,
        hodinova_sazba: 950,
        popis: 'Vyčtení paměti závad, kontrola akčních členů a provozních hodnot'
      },
      {
        id_ceniku: 'CEN-0002',
        kod: 'OLEJ-SERVIS',
        nazev_ukonu: 'Výměna motorového oleje a filtrů',
        vychozi_hodiny: 1.0,
        hodinova_sazba: 950,
        popis: 'Vypuštění starého oleje, výměna olejového a vzduchového filtru, nulování intervalu'
      },
      {
        id_ceniku: 'CEN-0003',
        kod: 'BRZDY-SERVIS',
        nazev_ukonu: 'Výměna předních brzdových destiček a kotoučů',
        vychozi_hodiny: 1.5,
        hodinova_sazba: 1050,
        popis: 'Demontáž, očištění nábojů, montáž nových kotoučů a destiček, odvzdušnění'
      },
      {
        id_ceniku: 'CEN-0004',
        kod: 'ELEKTRO-OPR',
        nazev_ukonu: 'Diagnostika a oprava elektroinstalace / dobíjení',
        vychozi_hodiny: 2.0,
        hodinova_sazba: 1150,
        popis: 'Měření dobíjecí soustavy, výměna alternátoru nebo kabelového svazku'
      },
      {
        id_ceniku: 'CEN-0005',
        kod: 'MOTOR-OPR',
        nazev_ukonu: 'Mechanická oprava motoru / výměna rozvodů',
        vychozi_hodiny: 3.5,
        hodinova_sazba: 1150,
        popis: 'Výměna rozvodové sady, vodní pumpy a nastavení časování motoru'
      },
      {
        id_ceniku: 'CEN-0006',
        kod: 'VYFUK-SONDA',
        nazev_ukonu: 'Výměna lambda sondy a kalibrace emisí',
        vychozi_hodiny: 1.0,
        hodinova_sazba: 1050,
        popis: 'Demontáž vadného snímače, montáž nové sondy, kontrola směsi'
      },
      {
        id_ceniku: 'CEN-0007',
        kod: 'TEST-VYSTUP',
        nazev_ukonu: 'Výstupní zkušební jízda a kontrolní diagnostika',
        vychozi_hodiny: 0.5,
        hodinova_sazba: 950,
        popis: 'Ověření funkčnosti vozidla po opravě v zátěži'
      }
    ];

    // Sklad dílů: kombinace dílů > 5 ks skladem i 0 ks skladem pro testování doobjednání
    var servisni_material = [
      {
        id_materialu: 'MAT-0001',
        kod_dilu: 'OLEJ-5W30',
        nazev: 'Motorový olej Castrol Edge 5W-30 (1 l)',
        mnozstvi_skladem: 18,
        mnozstvi_rezervovane: 5, // rezervováno pro ZAK-2026-002
        jednotkova_cena: 320,
        id_dodavatele: 'DOD-0001'
      },
      {
        id_materialu: 'MAT-0002',
        kod_dilu: 'FILTR-OLEJ',
        nazev: 'Olejový filtr Bosch P7004',
        mnozstvi_skladem: 12,
        mnozstvi_rezervovane: 1, // rezervováno pro ZAK-2026-002
        jednotkova_cena: 240,
        id_dodavatele: 'DOD-0001'
      },
      {
        id_materialu: 'MAT-0003',
        kod_dilu: 'FILTR-VZDUCH',
        nazev: 'Vzduchový filtr Mann C30005',
        mnozstvi_skladem: 9,
        mnozstvi_rezervovane: 0,
        jednotkova_cena: 410,
        id_dodavatele: 'DOD-0001'
      },
      {
        id_materialu: 'MAT-0004',
        kod_dilu: 'BRZDY-DEST-P',
        nazev: 'Brzdové destičky přední ATE (sada)',
        mnozstvi_skladem: 7,
        mnozstvi_rezervovane: 0,
        jednotkova_cena: 1450,
        id_dodavatele: 'DOD-0002'
      },
      {
        id_materialu: 'MAT-0005',
        kod_dilu: 'BRZDY-KOT-P',
        nazev: 'Brzdový kotouč přední Brembo (ks)',
        mnozstvi_skladem: 8,
        mnozstvi_rezervovane: 0,
        jednotkova_cena: 1890,
        id_dodavatele: 'DOD-0002'
      },
      {
        id_materialu: 'MAT-0006',
        kod_dilu: 'SVICKA-NGK',
        nazev: 'Zapalovací svíčka NGK Iridium (ks)',
        mnozstvi_skladem: 16,
        mnozstvi_rezervovane: 0,
        jednotkova_cena: 290,
        id_dodavatele: 'DOD-0001'
      },
      {
        id_materialu: 'MAT-0007',
        kod_dilu: 'LAMB-SONDA',
        nazev: 'Lambda sonda Bosch 0258017025',
        mnozstvi_skladem: 0,
        mnozstvi_rezervovane: 0,
        jednotkova_cena: 2850,
        id_dodavatele: 'DOD-0002'
      },
      {
        id_materialu: 'MAT-0008',
        kod_dilu: 'ALT-140A',
        nazev: 'Alternátor Valeo 140A',
        mnozstvi_skladem: 0,
        mnozstvi_rezervovane: 0,
        jednotkova_cena: 6400,
        id_dodavatele: 'DOD-0002'
      },
      {
        id_materialu: 'MAT-0009',
        kod_dilu: 'ROZVOD-SADA',
        nazev: 'Rozvodová sada s vodní pumpou INA',
        mnozstvi_skladem: 0,
        mnozstvi_rezervovane: 0,
        jednotkova_cena: 4200,
        id_dodavatele: 'DOD-0001'
      },
      {
        id_materialu: 'MAT-0010',
        kod_dilu: 'TERM-SKODA',
        nazev: 'Termostat chladicí kapaliny Mahle',
        mnozstvi_skladem: 0,
        mnozstvi_rezervovane: 0,
        jednotkova_cena: 1150,
        id_dodavatele: 'DOD-0001'
      }
    ];

    // Ukázkové zakázky v různých fázích procesu
    var zakazky = [
      {
        id_zakazky: 'ORD-0001',
        cislo_zakazky: 'ZAK-2026-001',
        id_zakaznika: 'ZAKZ-0001',
        id_vozidla: 'VOZ-0001',
        datum_prijeti: t(95),
        popis_pozadavku: 'Nepravidelný chod motoru za studena, svítí kontrolka motoru a mírný únik chladicí kapaliny.',
        stav: 'Nová',
        workflow_krok: 'CEKA_NA_DIAGNOSTIKU_VSTUPNI',
        lze_stanovit_cenu: false,
        odhadovana_cena: 0,
        navyseni_ceny: 0,
        konecna_cena: 0,
        datum_uzavreni: null,
        klice_prevzaty: true,
        vozidlo_prevzato: true,
        klice_vraceny: false,
        vozidlo_vraceno: false,
        smycka_navyseni: 0,
        odhad_prace: [],
        nabidka_rozpis: null,
        pending_navyseni: null,
        konecna_cena_rozpis: null
      },
      {
        id_zakazky: 'ORD-0002',
        cislo_zakazky: 'ZAK-2026-002',
        id_zakaznika: 'ZAKZ-0002',
        id_vozidla: 'VOZ-0002',
        datum_prijeti: t(220),
        popis_pozadavku: 'Pravidelný servisní interval – výměna motorového oleje a olejového filtru.',
        stav: 'Aktivní',
        workflow_krok: 'MATERIAL_REZERVOVAN',
        lze_stanovit_cenu: true,
        odhadovana_cena: 3375.90,
        navyseni_ceny: 0,
        konecna_cena: 0,
        datum_uzavreni: null,
        klice_prevzaty: true,
        vozidlo_prevzato: true,
        klice_vraceny: false,
        vozidlo_vraceno: false,
        smycka_navyseni: 0,
        odhad_prace: [
          {
            nazev_ukonu: 'Výměna motorového oleje a filtrů',
            odpracovane_hodiny: 1.0,
            hodinova_sazba: 950,
            cena_celkem: 950
          }
        ],
        nabidka_rozpis: {
          prace_bez_dph: 950,
          material_bez_dph: 1840,
          zaklad_bez_dph: 2790,
          dph_castka: 585.90,
          celkem_s_dph: 3375.90,
          vytvoreno: t(212)
        },
        pending_navyseni: null,
        konecna_cena_rozpis: null
      },
      {
        id_zakazky: 'ORD-0003',
        cislo_zakazky: 'ZAK-2026-003',
        id_zakaznika: 'ZAKZ-0003',
        id_vozidla: 'VOZ-0003',
        datum_prijeti: t(480),
        popis_pozadavku: 'Výměna předních brzdových destiček a kotoučů – pískání při brzdění.',
        stav: 'Uzavřená',
        workflow_krok: 'CEKA_NA_VOLBU_PLATBY',
        lze_stanovit_cenu: true,
        odhadovana_cena: 8234.05,
        navyseni_ceny: 0,
        konecna_cena: 8234.05,
        datum_uzavreni: t(18),
        klice_prevzaty: true,
        vozidlo_prevzato: true,
        klice_vraceny: false,
        vozidlo_vraceno: false,
        smycka_navyseni: 0,
        odhad_prace: [
          {
            nazev_ukonu: 'Výměna předních brzdových destiček a kotoučů',
            odpracovane_hodiny: 1.5,
            hodinova_sazba: 1050,
            cena_celkem: 1575
          }
        ],
        nabidka_rozpis: {
          prace_bez_dph: 1575,
          material_bez_dph: 5230,
          zaklad_bez_dph: 6805,
          dph_castka: 1429.05,
          celkem_s_dph: 8234.05,
          vytvoreno: t(470)
        },
        pending_navyseni: null,
        konecna_cena_rozpis: {
          prace_bez_dph: 1575,
          material_bez_dph: 5230,
          zaklad_bez_dph: 6805,
          dph_castka: 1429.05,
          celkem_s_dph: 8234.05,
          vytvoreno: t(18)
        }
      }
    ];

    var diagnostiky = [
      {
        id_diagnostiky: 'DIAG-0001',
        id_zakazky: 'ORD-0003',
        id_mechanika: 'MECH-01 (Karel Dvořáček)',
        typ: 'Výstupní',
        datum_cas: t(20),
        vysledek_popis: 'Brzdový účinek na válcové zkušebně souměrný, bez vibrací a pískání. Vozidlo plně funkční.',
        je_vozidlo_funkcni: true
      }
    ];

    var servisni_ukony = [
      {
        id_ukonu: 'UKON-0001',
        id_zakazky: 'ORD-0003',
        id_mechanika: 'MECH-01 (Karel Dvořáček)',
        nazev_ukonu: 'Výměna předních brzdových destiček a kotoučů',
        popis: 'Demontáž opotřebených brzd, očištění nábojů, montáž nových kotoučů Brembo a destiček ATE, zkušební jízda.',
        odpracovane_hodiny: 1.5,
        hodinova_sazba: 1050,
        cena_celkem: 1575
      }
    ];

    var polozky_materialu = [
      {
        id_polozky: 'POL-0001',
        id_zakazky: 'ORD-0002',
        id_materialu: 'MAT-0001',
        pozadovane_mnozstvi: 5,
        jednotkova_cena: 320,
        stav: 'Rezervováno',
        vlna: 1
      },
      {
        id_polozky: 'POL-0002',
        id_zakazky: 'ORD-0002',
        id_materialu: 'MAT-0002',
        pozadovane_mnozstvi: 1,
        jednotkova_cena: 240,
        stav: 'Rezervováno',
        vlna: 1
      },
      {
        id_polozky: 'POL-0003',
        id_zakazky: 'ORD-0003',
        id_materialu: 'MAT-0004',
        pozadovane_mnozstvi: 1,
        jednotkova_cena: 1450,
        stav: 'Odepsáno',
        vlna: 1
      },
      {
        id_polozky: 'POL-0004',
        id_zakazky: 'ORD-0003',
        id_materialu: 'MAT-0005',
        pozadovane_mnozstvi: 2,
        jednotkova_cena: 1890,
        stav: 'Odepsáno',
        vlna: 1
      }
    ];

    var objednavky_dodavateli = [];

    var platby = [
      {
        id_platby: 'PLT-0001',
        id_zakazky: 'ORD-0003',
        cislo_faktury: 'FV-2026-0001',
        zpusob_platby: null,
        castka: 8234.05,
        stav_platby: 'Čeká',
        datum_uhrady: null,
        posledni_chyba: null
      }
    ];

    var zpravy = [
      {
        id_zpravy: 'MSG-0001',
        id_zakazky: 'ORD-0002',
        odesilatel: 'Přijímací technik',
        prijemce: 'Zákazník',
        nazev_toku: 'Informace o výši ceny',
        obsah: 'Cenová nabídka pro zakázku ZAK-2026-002 činí 3 375,90 Kč s DPH.',
        datum_cas: t(210)
      },
      {
        id_zpravy: 'MSG-0002',
        id_zakazky: 'ORD-0002',
        odesilatel: 'Zákazník',
        prijemce: 'Přijímací technik',
        nazev_toku: 'Rozhodnutí o nabídce',
        obsah: 'Zákazník přijal cenovou nabídku 3 375,90 Kč s DPH.',
        datum_cas: t(205)
      },
      {
        id_zpravy: 'MSG-0003',
        id_zakazky: 'ORD-0003',
        odesilatel: 'IS autoservisu',
        prijemce: 'Zákazník',
        nazev_toku: 'Oznámení',
        obsah: 'Zakázka ZAK-2026-003 byla úspěšně dokončena a označena jako uzavřená. Konečná cena: 8 234,05 Kč s DPH.',
        datum_cas: t(18)
      },
      {
        id_zpravy: 'MSG-0004',
        id_zakazky: 'ORD-0003',
        odesilatel: 'IS autoservisu',
        prijemce: 'Zákazník',
        nazev_toku: 'Způsob platby',
        obsah: 'Prosíme o volbu způsobu platby (Faktura / Hotově) pro zakázku ZAK-2026-003.',
        datum_cas: t(18)
      }
    ];

    var audit_log = [
      {
        id_logu: 'LOG-0001',
        id_zakazky: 'ORD-0001',
        cislo_zakazky: 'ZAK-2026-001',
        datum_cas: t(95),
        role: 'Zákazník',
        uzivatel: 'Jan Novák',
        typ_kroku: 'Send Task',
        bpmn_id: 'Activity_0rabcmx',
        akce: 'Předat požadavek na servis',
        detail: 'Zákazník předal požadavek: Nepravidelný chod motoru za studena.',
        predchozi_krok: null,
        novy_krok: 'CEKA_NA_PRIJEM'
      },
      {
        id_logu: 'LOG-0002',
        id_zakazky: 'ORD-0001',
        cislo_zakazky: 'ZAK-2026-001',
        datum_cas: t(94),
        role: 'Přijímací technik',
        uzivatel: 'Bc. Martin Král (Přijímací technik)',
        typ_kroku: 'User Task',
        bpmn_id: 'Activity_03r4uhv',
        akce: 'Převzít klíče, vozidlo a založit zakázku v IS',
        detail: 'Převzaty klíče a Škoda Octavia III (5A4 8921). Brána „Lze stanovit cenu?“: Ne → předáno na vstupní diagnostiku.',
        predchozi_krok: 'CEKA_NA_PRIJEM',
        novy_krok: 'CEKA_NA_DIAGNOSTIKU_VSTUPNI'
      },
      {
        id_logu: 'LOG-0003',
        id_zakazky: 'ORD-0002',
        cislo_zakazky: 'ZAK-2026-002',
        datum_cas: t(220),
        role: 'Přijímací technik',
        uzivatel: 'Bc. Martin Král (Přijímací technik)',
        typ_kroku: 'User Task',
        bpmn_id: 'Activity_03r4uhv',
        akce: 'Založit zakázku v IS',
        detail: 'Převzaty klíče a VW Golf VII (3B8 4410). Brána „Lze stanovit cenu?“: Ano.',
        predchozi_krok: null,
        novy_krok: 'PRIPRAVENA_NABIDKA'
      },
      {
        id_logu: 'LOG-0004',
        id_zakazky: 'ORD-0002',
        cislo_zakazky: 'ZAK-2026-002',
        datum_cas: t(212),
        role: 'IS autoservisu',
        uzivatel: 'IS autoservisu (Service Task)',
        typ_kroku: 'Service Task',
        bpmn_id: 'Activity_0nn04v7',
        akce: 'Vytvořit cenovou nabídku zakázky z IS',
        detail: 'Automaticky kalkulována nabídka: 2 790,00 Kč bez DPH (3 375,90 Kč s DPH).',
        predchozi_krok: 'PRIPRAVENA_NABIDKA',
        novy_krok: 'PRIPRAVENA_NABIDKA'
      },
      {
        id_logu: 'LOG-0005',
        id_zakazky: 'ORD-0002',
        cislo_zakazky: 'ZAK-2026-002',
        datum_cas: t(210),
        role: 'Přijímací technik',
        uzivatel: 'Bc. Martin Král (Přijímací technik)',
        typ_kroku: 'Send Task',
        bpmn_id: 'Activity_176vrdb',
        akce: 'Sdělit cenovou nabídku',
        detail: 'Cenová nabídka odeslána zákazníkovi Petra Svobodová.',
        predchozi_krok: 'PRIPRAVENA_NABIDKA',
        novy_krok: 'CEKA_NA_SCHVALENI_NABIDKY'
      },
      {
        id_logu: 'LOG-0006',
        id_zakazky: 'ORD-0002',
        cislo_zakazky: 'ZAK-2026-002',
        datum_cas: t(205),
        role: 'Zákazník',
        uzivatel: 'Petra Svobodová',
        typ_kroku: 'Send Task',
        bpmn_id: 'Activity_04gh7p5',
        akce: 'Přijmout cenovou nabídku',
        detail: 'Zákazník souhlasí s cenou 3 375,90 Kč s DPH.',
        predchozi_krok: 'CEKA_NA_SCHVALENI_NABIDKY',
        novy_krok: 'NABIDKA_SCHVALENA'
      },
      {
        id_logu: 'LOG-0007',
        id_zakazky: 'ORD-0002',
        cislo_zakazky: 'ZAK-2026-002',
        datum_cas: t(200),
        role: 'Přijímací technik',
        uzivatel: 'Bc. Martin Král (Přijímací technik)',
        typ_kroku: 'User Task',
        bpmn_id: 'Activity_199g9bz',
        akce: 'Označit zakázku v IS jako aktivní',
        detail: 'Stav zakázky změněn z „Nová“ na „Aktivní“.',
        predchozi_krok: 'NABIDKA_SCHVALENA',
        novy_krok: 'NABIDKA_SCHVALENA'
      },
      {
        id_logu: 'LOG-0008',
        id_zakazky: 'ORD-0002',
        cislo_zakazky: 'ZAK-2026-002',
        datum_cas: t(200),
        role: 'IS autoservisu',
        uzivatel: 'IS autoservisu (Service Task)',
        typ_kroku: 'Service Task',
        bpmn_id: 'Activity_0c7yyls',
        akce: 'Ověřit dostupnost servisního materiálu v IS',
        detail: 'Všechny položky (OLEJ-5W30: 5 ks, FILTR-OLEJ: 1 ks) jsou skladem.',
        predchozi_krok: 'NABIDKA_SCHVALENA',
        novy_krok: 'NABIDKA_SCHVALENA'
      },
      {
        id_logu: 'LOG-0009',
        id_zakazky: 'ORD-0002',
        cislo_zakazky: 'ZAK-2026-002',
        datum_cas: t(200),
        role: 'IS autoservisu',
        uzivatel: 'IS autoservisu (Service Task)',
        typ_kroku: 'Service Task',
        bpmn_id: 'Activity_0gc4vb2',
        akce: 'Zarezervovat materiál v IS',
        detail: 'Rezervováno 5× OLEJ-5W30 a 1× FILTR-OLEJ na zakázku ZAK-2026-002.',
        predchozi_krok: 'NABIDKA_SCHVALENA',
        novy_krok: 'MATERIAL_REZERVOVAN'
      },
      {
        id_logu: 'LOG-0010',
        id_zakazky: 'ORD-0003',
        cislo_zakazky: 'ZAK-2026-003',
        datum_cas: t(480),
        role: 'Přijímací technik',
        uzivatel: 'Bc. Martin Král (Přijímací technik)',
        typ_kroku: 'User Task',
        bpmn_id: 'Activity_03r4uhv',
        akce: 'Založit a schválit zakázku (průchod skladem a servisem)',
        detail: 'Založena zakázka pro Hyundai i30 (2S9 7102), materiál skladem rezervován a odepsán.',
        predchozi_krok: null,
        novy_krok: 'PRIPRAVENO_K_SERVISU'
      },
      {
        id_logu: 'LOG-0011',
        id_zakazky: 'ORD-0003',
        cislo_zakazky: 'ZAK-2026-003',
        datum_cas: t(35),
        role: 'Mechanik',
        uzivatel: 'Karel Dvořáček (Mechanik)',
        typ_kroku: 'User Task',
        bpmn_id: 'Activity_1n80wq8',
        akce: 'Zapsat provedené úkony do IS',
        detail: 'Zapsán úkon: Výměna předních brzdových destiček a kotoučů (1,5 hod × 1 050 Kč = 1 575 Kč bez DPH).',
        predchozi_krok: 'PRIPRAVENO_K_SERVISU',
        novy_krok: 'CEKA_NA_VYSTUPNI_DIAGNOSTIKU'
      },
      {
        id_logu: 'LOG-0012',
        id_zakazky: 'ORD-0003',
        cislo_zakazky: 'ZAK-2026-003',
        datum_cas: t(20),
        role: 'Mechanik',
        uzivatel: 'Karel Dvořáček (Mechanik)',
        typ_kroku: 'User Task',
        bpmn_id: 'Activity_06m34ap',
        akce: 'Zaznamenat výsledek diagnostiky do IS',
        detail: 'Výstupní diagnostika: Vozidlo je funkční (Ano).',
        predchozi_krok: 'CEKA_NA_VYSTUPNI_DIAGNOSTIKU',
        novy_krok: 'CEKA_NA_VYSTUPNI_DIAGNOSTIKU'
      },
      {
        id_logu: 'LOG-0013',
        id_zakazky: 'ORD-0003',
        cislo_zakazky: 'ZAK-2026-003',
        datum_cas: t(18),
        role: 'IS autoservisu',
        uzivatel: 'IS autoservisu (Service Task)',
        typ_kroku: 'Service Task',
        bpmn_id: 'Activity_0ttbzb6',
        akce: 'Vypočítat konečnou cenu zakázky',
        detail: 'Úkony 1 575 Kč + materiál 5 230 Kč = 6 805 Kč bez DPH + DPH 21 % (1 429,05 Kč) = 8 234,05 Kč s DPH.',
        predchozi_krok: 'CEKA_NA_VYSTUPNI_DIAGNOSTIKU',
        novy_krok: 'CEKA_NA_VOLBU_PLATBY'
      },
      {
        id_logu: 'LOG-0014',
        id_zakazky: 'ORD-0003',
        cislo_zakazky: 'ZAK-2026-003',
        datum_cas: t(18),
        role: 'IS autoservisu',
        uzivatel: 'IS autoservisu (Service Task)',
        typ_kroku: 'Service Task',
        bpmn_id: 'Activity_0sdbbzr',
        akce: 'Označit zakázku v IS jako uzavřenou',
        detail: 'Stav zakázky změněn na „Uzavřená“, vystavena faktura FV-2026-0001 a odesláno oznámení + dotaz na způsob platby.',
        predchozi_krok: 'CEKA_NA_VOLBU_PLATBY',
        novy_krok: 'CEKA_NA_VOLBU_PLATBY'
      }
    ];

    return {
      schema_version: SCHEMA_VERSION,
      dph_sazba: DPH_SAZBA,
      dodavatele: dodavatele,
      zakaznici: zakaznici,
      vozidla: vozidla,
      cenik_ukonu: cenik_ukonu,
      servisni_material: servisni_material,
      zakazky: zakazky,
      diagnostiky: diagnostiky,
      servisni_ukony: servisni_ukony,
      polozky_materialu: polozky_materialu,
      objednavky_dodavateli: objednavky_dodavateli,
      platby: platby,
      zpravy: zpravy,
      audit_log: audit_log
    };
  }

  function validateDBShape(obj) {
    if (!obj || typeof obj !== 'object') return false;
    var requiredArrays = [
      'dodavatele',
      'zakaznici',
      'vozidla',
      'cenik_ukonu',
      'servisni_material',
      'zakazky',
      'diagnostiky',
      'servisni_ukony',
      'polozky_materialu',
      'objednavky_dodavateli',
      'platby',
      'zpravy',
      'audit_log'
    ];
    for (var i = 0; i < requiredArrays.length; i++) {
      if (!Array.isArray(obj[requiredArrays[i]])) return false;
    }
    return true;
  }

  function loadDB() {
    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (validateDBShape(parsed)) {
          return parsed;
        }
      }
    } catch (e) {
      // Pokud localStorage selže nebo je poškozen, použije se seed DB
    }
    var seed = createSeedDatabase();
    saveDB(seed);
    return seed;
  }

  function saveDB(db) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
      return true;
    } catch (e) {
      return false;
    }
  }

  function resetDB() {
    var seed = createSeedDatabase();
    saveDB(seed);
    return seed;
  }

  function exportDB(db) {
    var dataStr = JSON.stringify(db, null, 2);
    var blob = new Blob([dataStr], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    var d = new Date();
    var fname =
      'autoservis-db-' +
      d.getFullYear() + '-' +
      pad2(d.getMonth() + 1) + '-' +
      pad2(d.getDate()) + '.json';
    a.href = url;
    a.download = fname;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function importDBFromJson(jsonText) {
    var parsed = JSON.parse(jsonText);
    if (!validateDBShape(parsed)) {
      throw new Error('Neplatná struktura JSON souboru databáze IS autoservisu.');
    }
    if (typeof parsed.dph_sazba !== 'number') {
      parsed.dph_sazba = DPH_SAZBA;
    }
    parsed.schema_version = SCHEMA_VERSION;
    saveDB(parsed);
    return parsed;
  }

  // Pomocné selektory
  function findById(list, field, id) {
    for (var i = 0; i < list.length; i++) {
      if (list[i][field] === id) return list[i];
    }
    return null;
  }

  function getFreeStock(mat) {
    if (!mat) return 0;
    return Math.max(0, (Number(mat.mnozstvi_skladem) || 0) - (Number(mat.mnozstvi_rezervovane) || 0));
  }

  AutoServis.Data = {
    STORAGE_KEY: STORAGE_KEY,
    DPH_SAZBA: DPH_SAZBA,
    formatDateTime: formatDateTime,
    formatDate: formatDate,
    formatCZK: formatCZK,
    round2: round2,
    escapeHtml: escapeHtml,
    nextId: nextId,
    nextOrderNumber: nextOrderNumber,
    nextInvoiceNumber: nextInvoiceNumber,
    addDaysIso: addDaysIso,
    createSeedDatabase: createSeedDatabase,
    loadDB: loadDB,
    saveDB: saveDB,
    resetDB: resetDB,
    exportDB: exportDB,
    importDBFromJson: importDBFromJson,
    findById: findById,
    getFreeStock: getFreeStock
  };
})(window);
