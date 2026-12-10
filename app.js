/**
 * Uživatelské rozhraní a řízení interakcí IS autoservisu.
 * Pure Vanilla JS (ES6+), nulová závislost na serveru nebo buildu.
 */
(function (global) {
  'use strict';

  var Data = global.AutoServis.Data;
  var WF = global.AutoServis.Workflow;
  var ROLES = WF.ROLES;
  var esc = Data.escapeHtml;

  var ROLE_TABS = [
    ROLES.PRIJIMACI_TECHNIK,
    ROLES.MECHANIK,
    ROLES.SKLADNIK,
    ROLES.ZAKAZNIK
  ];

  var MODULE_TABS = ['Sklad & ceník', 'Log IS'];

  var state = {
    db: Data.loadDB(),
    activeRole: ROLES.PRIJIMACI_TECHNIK,
    activeView: ROLES.PRIJIMACI_TECHNIK,
    selectedOrderId: null,
    detailSubTab: 'prehled', // 'prehled' | 'zpravy' | 'audit'
    customerFilterId: 'ALL',
    showReadonlyOrders: true,
    logOrderFilter: 'ALL',
    logRoleFilter: 'ALL'
  };

  function roleClass(role) {
    if (role === ROLES.MECHANIK) return 'mechanik';
    if (role === ROLES.SKLADNIK) return 'skladnik';
    if (role === ROLES.ZAKAZNIK) return 'zakaznik';
    if (role === ROLES.IS_SYSTEM) return 'system';
    return 'technik';
  }

  function orderStatusBadge(stav) {
    if (stav === 'Nová') return '<span class="badge badge-nova">Nová</span>';
    if (stav === 'Aktivní') return '<span class="badge badge-aktivni">Aktivní</span>';
    if (stav === 'Uzavřená') return '<span class="badge badge-uzavrena">Uzavřená</span>';
    if (stav === 'Zrušená') return '<span class="badge badge-zrusena">Zrušená</span>';
    return '<span class="badge badge-neutral">' + esc(stav) + '</span>';
  }

  function stepTypeBadge(typ) {
    if (typ === 'Service Task') return '<span class="badge badge-service">Service Task</span>';
    if (typ === 'User Task') return '<span class="badge badge-user">User Task</span>';
    if (typ === 'Manual Task') return '<span class="badge badge-manual">Manual Task</span>';
    if (typ === 'Send Task') return '<span class="badge badge-send">Send Task</span>';
    if (typ === 'Gateway') return '<span class="badge badge-gateway">Gateway</span>';
    return '<span class="badge badge-neutral">' + esc(typ) + '</span>';
  }

  function showToast(message, type) {
    var root = document.getElementById('toast-root');
    if (!root) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (type || 'info');
    el.textContent = message;
    root.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 4200);
  }

  function getActiveTasksForRole(role) {
    var list = [];
    for (var i = 0; i < state.db.zakazky.length; i++) {
      var z = state.db.zakazky[i];
      if (role === ROLES.ZAKAZNIK && state.customerFilterId !== 'ALL' && z.id_zakaznika !== state.customerFilterId) {
        continue;
      }
      var meta = WF.getStepMeta(z.workflow_krok);
      if (meta.role === role) {
        list.push(z);
      }
    }
    list.sort(function (a, b) {
      return new Date(b.datum_prijeti) - new Date(a.datum_prijeti);
    });
    return list;
  }

  function getOtherOrdersForRole(role) {
    var list = [];
    for (var i = 0; i < state.db.zakazky.length; i++) {
      var z = state.db.zakazky[i];
      if (role === ROLES.ZAKAZNIK && state.customerFilterId !== 'ALL' && z.id_zakaznika !== state.customerFilterId) {
        continue;
      }
      var meta = WF.getStepMeta(z.workflow_krok);
      if (meta.role !== role) {
        list.push(z);
      }
    }
    list.sort(function (a, b) {
      return new Date(b.datum_prijeti) - new Date(a.datum_prijeti);
    });
    return list;
  }

  function countRoleTasks(role) {
    var cnt = 0;
    for (var i = 0; i < state.db.zakazky.length; i++) {
      var meta = WF.getStepMeta(state.db.zakazky[i].workflow_krok);
      if (meta.role === role) cnt++;
    }
    return cnt;
  }

  function on(id, eventName, handler) {
    var el = document.getElementById(id);
    if (el) {
      el.addEventListener(eventName, handler);
    }
    return el;
  }

  function ensureValidSelectedOrder() {
    var exists = state.selectedOrderId && Data.findById(state.db.zakazky, 'id_zakazky', state.selectedOrderId);
    if (exists) {
      if (
        state.activeView === ROLES.ZAKAZNIK &&
        state.customerFilterId !== 'ALL' &&
        exists.id_zakaznika !== state.customerFilterId
      ) {
        exists = null;
      } else {
        return;
      }
    }
    var activeTasks = getActiveTasksForRole(state.activeRole);
    if (activeTasks.length > 0) {
      state.selectedOrderId = activeTasks[0].id_zakazky;
      return;
    }
    var others = getOtherOrdersForRole(state.activeRole);
    if (others.length > 0) {
      state.selectedOrderId = others[0].id_zakazky;
    } else {
      state.selectedOrderId = null;
    }
  }

  function selectFirstTaskForRole(role) {
    var tasks = getActiveTasksForRole(role);
    if (tasks.length > 0) {
      state.selectedOrderId = tasks[0].id_zakazky;
      return;
    }
    var others = getOtherOrdersForRole(role);
    if (role === ROLES.ZAKAZNIK && state.customerFilterId !== 'ALL') {
      state.selectedOrderId = others.length > 0 ? others[0].id_zakazky : null;
      return;
    }
    if (!state.selectedOrderId && others.length > 0) {
      state.selectedOrderId = others[0].id_zakazky;
    }
  }

  function renderTopNav() {
    var roleTabsEl = document.getElementById('role-tabs');
    var modTabsEl = document.getElementById('module-tabs');

    var roleHtml = '';
    for (var i = 0; i < ROLE_TABS.length; i++) {
      var r = ROLE_TABS[i];
      var cnt = countRoleTasks(r);
      var isActive = state.activeView === r;
      roleHtml +=
        '<button type="button" class="nav-tab ' +
        (isActive ? 'active' : '') +
        '" data-tab="' +
        esc(r) +
        '">' +
        '<span>' +
        esc(r) +
        '</span>' +
        '<span class="nav-count ' +
        (cnt === 0 ? 'zero' : '') +
        '">' +
        cnt +
        '</span>' +
        '</button>';
    }
    roleTabsEl.innerHTML = roleHtml;

    var modHtml = '';
    for (var j = 0; j < MODULE_TABS.length; j++) {
      var m = MODULE_TABS[j];
      var isModActive = state.activeView === m;
      modHtml +=
        '<button type="button" class="nav-tab ' +
        (isModActive ? 'active' : '') +
        '" data-tab="' +
        esc(m) +
        '">' +
        esc(m) +
        '</button>';
    }
    modTabsEl.innerHTML = modHtml;

    var allBtns = document.querySelectorAll('.nav-tab');
    for (var k = 0; k < allBtns.length; k++) {
      allBtns[k].addEventListener('click', function () {
        var tab = this.getAttribute('data-tab');
        if (ROLE_TABS.indexOf(tab) !== -1) {
          state.activeRole = tab;
          state.activeView = tab;
          selectFirstTaskForRole(tab);
        } else {
          state.activeView = tab;
        }
        render();
      });
    }
  }

  function renderRoleBanner() {
    var banner = document.getElementById('role-banner');
    var r = state.activeRole;
    var rCls = 'role-' + roleClass(r);
    var desc = '';

    if (state.activeView === 'Sklad & ceník') {
      desc =
        'Evidence skladových karet dílů, objednávek u dodavatelů, ceníku servisních úkonů a oprávněné správy zákazníků (přihlášená role: ' +
        r +
        ').';
    } else if (state.activeView === 'Log IS') {
      desc =
        'Kompletní chronologický auditní záznam ručních kroků, automatických Service Tasků a zpráv mezi zákazníkem a servisem.';
    } else if (r === ROLES.PRIJIMACI_TECHNIK) {
      desc =
        'Příjem vozidel a klíčů, zakládání zakázek v IS, předání nabídek, aktivace/zrušení zakázky, potvrzení hotovosti a finální výdej.';
    } else if (r === ROLES.MECHANIK) {
      desc =
        'Vstupní diagnostika a specifikace materiálu, vyžádání dílů ze skladu, realizace oprav, zápis úkonů a výstupní kontrola funkčnosti.';
    } else if (r === ROLES.SKLADNIK) {
      desc =
        'Simulace a převzetí dodávek od dodavatelů, naskladnění do IS, fyzický výdej a odpis rezervovaného materiálu na zakázku.';
    } else if (r === ROLES.ZAKAZNIK) {
      desc =
        'Zadání požadavku na servis, schválení či odmítnutí cenové nabídky a navýšení ceny, volba platby a úhrada faktury.';
    }

    var rightHtml = '';
    if (state.activeView === ROLES.PRIJIMACI_TECHNIK) {
      rightHtml =
        '<button type="button" class="btn btn-primary" id="btn-new-direct-order">+ Nová zakázka (přímý příjem)</button>';
    } else if (state.activeView === ROLES.ZAKAZNIK) {
      var custOpts = '<option value="ALL"' + (state.customerFilterId === 'ALL' ? ' selected' : '') + '>Všichni zákazníci (přehled)</option>';
      for (var i = 0; i < state.db.zakaznici.length; i++) {
        var c = state.db.zakaznici[i];
        custOpts +=
          '<option value="' +
          esc(c.id_zakaznika) +
          '"' +
          (state.customerFilterId === c.id_zakaznika ? ' selected' : '') +
          '>' +
          esc(c.jmeno + ' ' + c.prijmeni) +
          '</option>';
      }
      rightHtml =
        '<select class="select" id="select-customer-filter" style="width:auto; min-width:210px;" aria-label="Filtr zákazníka">' +
        custOpts +
        '</select>' +
        '<button type="button" class="btn btn-primary" id="btn-customer-new-request">+ Nový požadavek na servis</button>';
    }

    banner.innerHTML =
      '<div class="role-banner-inner">' +
      '<div class="role-banner-left">' +
      '<span class="role-pill ' +
      rCls +
      '">Aktivní role: ' +
      esc(r) +
      '</span>' +
      '<span class="role-desc">' +
      esc(desc) +
      '</span>' +
      '</div>' +
      '<div class="role-banner-actions">' +
      rightHtml +
      '</div>' +
      '</div>';

    var btnDirect = document.getElementById('btn-new-direct-order');
    if (btnDirect) {
      btnDirect.addEventListener('click', function () {
        openIntakeModal(null);
      });
    }

    var btnCustReq = document.getElementById('btn-customer-new-request');
    if (btnCustReq) {
      btnCustReq.addEventListener('click', openCustomerRequestModal);
    }

    var selCustFilter = document.getElementById('select-customer-filter');
    if (selCustFilter) {
      selCustFilter.addEventListener('change', function () {
        state.customerFilterId = this.value;
        selectFirstTaskForRole(ROLES.ZAKAZNIK);
        render();
      });
    }
  }

  function renderOrderCard(z, isReadonly) {
    var cust = Data.findById(state.db.zakaznici, 'id_zakaznika', z.id_zakaznika);
    var veh = Data.findById(state.db.vozidla, 'id_vozidla', z.id_vozidla);
    var meta = WF.getStepMeta(z.workflow_krok);
    var selected = state.selectedOrderId === z.id_zakazky;
    var rCls = isReadonly ? 'readonly' : 'role-' + roleClass(meta.role);
    var turnInfo = meta.role ? 'Na tahu: ' + meta.role : 'Dokončeno';

    return (
      '<div class="order-item ' +
      rCls +
      (selected ? ' selected' : '') +
      '" data-order-id="' +
      esc(z.id_zakazky) +
      '">' +
      '<div class="order-item-top">' +
      '<span class="order-number">' +
      esc(z.cislo_zakazky) +
      '</span>' +
      orderStatusBadge(z.stav) +
      '</div>' +
      '<div class="order-vehicle">' +
      (veh ? esc(veh.znacka + ' ' + veh.model + ' · ' + veh.spz) : 'Vozidlo') +
      '</div>' +
      '<div class="order-customer">' +
      (cust ? esc(cust.jmeno + ' ' + cust.prijmeni) : '') +
      ' · ' +
      esc(Data.formatDateTime(z.datum_prijeti)) +
      '</div>' +
      '<div class="order-step-label">' +
      esc(meta.label) +
      '</div>' +
      (isReadonly
        ? '<div class="meta-sub" style="margin-top:4px;">' + esc(turnInfo) + '</div>'
        : '') +
      '</div>'
    );
  }

  function renderStepper(zakazka) {
    var meta = WF.getStepMeta(zakazka.workflow_krok);
    var currentStage = meta.stageIndex;
    var items = WF.getOrderMaterials(state.db, zakazka.id_zakazky);
    var hasActiveOrUsedMaterials = false;
    for (var m = 0; m < items.length; m++) {
      if (items[m].stav !== 'Zrušeno') {
        hasActiveOrUsedMaterials = true;
        break;
      }
    }

    var html = '<div class="stepper-box"><div class="stepper-track">';
    for (var i = 0; i < WF.STEPPER_STAGES.length; i++) {
      var st = WF.STEPPER_STAGES[i];
      var cls = 'step-node';
      var badgeIcon = String(i + 1);
      var subText = st.subtitle;

      if (meta.isCancelledBranch) {
        if (i <= 2 && i < currentStage) {
          cls += ' done';
          badgeIcon = '✓';
        } else if (i === currentStage) {
          cls += ' cancelled';
          badgeIcon = '✕';
        } else if (i > 2 && i < 6) {
          cls += ' skipped';
          subText = 'Přeskočeno (zrušeno)';
        }
      } else {
        if (meta.isTerminal) {
          if (i === 3 && !hasActiveOrUsedMaterials) {
            cls += ' skipped';
            badgeIcon = '—';
            subText = 'Bez materiálu ze skladu';
          } else {
            cls += ' done';
            badgeIcon = '✓';
          }
        } else if (i < currentStage) {
          if (i === 3 && !hasActiveOrUsedMaterials) {
            cls += ' skipped';
            badgeIcon = '—';
            subText = 'Bez materiálu ze skladu';
          } else {
            cls += ' done';
            badgeIcon = '✓';
          }
        } else if (i === currentStage) {
          cls += ' current';
        }
      }

      html +=
        '<div class="' +
        cls +
        '">' +
        '<div class="step-num">' +
        badgeIcon +
        '</div>' +
        '<div class="step-title">' +
        esc(st.title) +
        '</div>' +
        '<div class="step-sub">' +
        esc(subText) +
        (i === 4 && zakazka.smycka_navyseni > 0
          ? ' <strong>(Smyčka #' + zakazka.smycka_navyseni + ')</strong>'
          : '') +
        '</div>' +
        '</div>';
    }
    html += '</div>';

    var isMine = meta.role === state.activeRole;
    var barCls = 'turn-bar';
    if (meta.isTerminal) {
      barCls += ' terminal' + (meta.isCancelledBranch ? ' cancelled' : '');
    } else if (isMine) {
      barCls += ' mine';
    }

    html +=
      '<div class="' +
      barCls +
      '">' +
      '<div>' +
      '<strong>Aktuální krok BPMN:</strong> ' +
      esc(meta.bpmnName) +
      ' <span class="mono" style="color:var(--text-subtle);">(' +
      esc(zakazka.workflow_krok) +
      ')</span>' +
      '</div>' +
      '<div>' +
      (meta.role
        ? '<span class="role-pill role-' +
          roleClass(meta.role) +
          '">Na tahu: ' +
          esc(meta.role) +
          '</span>'
        : '<span class="badge ' +
          (meta.isCancelledBranch ? 'badge-zrusena' : 'badge-uzavrena') +
          '">Proces ukončen</span>') +
      '</div>' +
      '</div></div>';

    return html;
  }

  function renderPriceBreakdownBox(title, rozpis) {
    if (!rozpis) return '';
    return (
      '<div class="price-summary" style="margin-top:10px;">' +
      '<div style="font-weight:700; margin-bottom:6px;">' +
      esc(title) +
      '</div>' +
      '<div class="price-row"><span>Práce (bez DPH):</span><span>' +
      Data.formatCZK(rozpis.prace_bez_dph) +
      '</span></div>' +
      '<div class="price-row"><span>Materiál a díly (bez DPH):</span><span>' +
      Data.formatCZK(rozpis.material_bez_dph) +
      '</span></div>' +
      '<div class="price-row"><span>Základ celkem bez DPH:</span><span>' +
      Data.formatCZK(rozpis.zaklad_bez_dph) +
      '</span></div>' +
      '<div class="price-row"><span>DPH 21 %:</span><span>' +
      Data.formatCZK(rozpis.dph_castka) +
      '</span></div>' +
      '<div class="price-row total"><span>Celkem s DPH:</span><span>' +
      Data.formatCZK(rozpis.celkem_s_dph) +
      '</span></div>' +
      '</div>'
    );
  }

  function buildMaterialSelectOptions(selectedId) {
    var html = '<option value="">— Vyberte díl ze skladu —</option>';
    for (var i = 0; i < state.db.servisni_material.length; i++) {
      var m = state.db.servisni_material[i];
      var free = Data.getFreeStock(m);
      var stockText = free > 0 ? 'volné: ' + free + ' ks' : '0 ks skladem (objedná se)';
      html +=
        '<option value="' +
        esc(m.id_materialu) +
        '"' +
        (selectedId === m.id_materialu ? ' selected' : '') +
        '>' +
        esc(m.kod_dilu + ' – ' + m.nazev + ' | ' + Data.formatCZK(m.jednotkova_cena) + ' (' + stockText + ')') +
        '</option>';
    }
    return html;
  }

  function appendMaterialRow(container, prefillMatId, prefillQty) {
    if (!container) return;
    var row = document.createElement('div');
    row.className = 'line-item-row';
    row.innerHTML =
      '<select class="select mat-select">' +
      buildMaterialSelectOptions(prefillMatId || '') +
      '</select>' +
      '<input type="number" class="input mat-qty" min="1" step="1" value="' +
      (prefillQty || 1) +
      '" placeholder="Ks">' +
      '<button type="button" class="btn btn-secondary btn-sm btn-remove-row" title="Odebrat řádek">✕</button>';
    row.querySelector('.btn-remove-row').addEventListener('click', function () {
      if (row.parentNode) row.parentNode.removeChild(row);
    });
    container.appendChild(row);
  }

  function appendLaborRow(container, prefill) {
    if (!container) return;
    var p = prefill || {};
    var row = document.createElement('div');
    row.className = 'line-item-row labor-row';
    row.innerHTML =
      '<input type="text" class="input labor-name" placeholder="Název servisního úkonu" value="' +
      esc(p.nazev_ukonu || '') +
      '">' +
      '<input type="number" class="input labor-hours" min="0.25" step="0.25" placeholder="Hod" value="' +
      esc(p.odpracovane_hodiny !== undefined ? p.odpracovane_hodiny : 1) +
      '">' +
      '<input type="number" class="input labor-rate" min="0" step="50" placeholder="Kč/h" value="' +
      esc(p.hodinova_sazba !== undefined ? p.hodinova_sazba : 950) +
      '">' +
      '<button type="button" class="btn btn-secondary btn-sm btn-remove-row" title="Odebrat úkon">✕</button>';
    row.querySelector('.btn-remove-row').addEventListener('click', function () {
      if (row.parentNode) row.parentNode.removeChild(row);
    });
    container.appendChild(row);
  }

  function readMaterialRows(container) {
    if (!container) return [];
    var rows = container.querySelectorAll('.line-item-row');
    var result = [];
    for (var i = 0; i < rows.length; i++) {
      var selEl = rows[i].querySelector('.mat-select');
      var qtyEl = rows[i].querySelector('.mat-qty');
      if (!selEl || !qtyEl) continue;
      var idMat = selEl.value;
      var qty = Math.floor(Number(qtyEl.value));
      if (idMat && !isNaN(qty) && qty > 0) {
        result.push({ id_materialu: idMat, pozadovane_mnozstvi: qty });
      }
    }
    return result;
  }

  function readLaborRows(container) {
    if (!container) return [];
    var rows = container.querySelectorAll('.line-item-row.labor-row');
    var result = [];
    for (var i = 0; i < rows.length; i++) {
      var nameEl = rows[i].querySelector('.labor-name');
      var hoursEl = rows[i].querySelector('.labor-hours');
      var rateEl = rows[i].querySelector('.labor-rate');
      if (!nameEl || !hoursEl || !rateEl) continue;
      var name = nameEl.value.trim();
      var hours = Number(hoursEl.value);
      var rate = Number(rateEl.value);
      if (name && !isNaN(hours) && hours > 0 && !isNaN(rate) && rate >= 0) {
        result.push({
          nazev_ukonu: name,
          odpracovane_hodiny: hours,
          hodinova_sazba: rate,
          cena_celkem: Data.round2(hours * rate),
          popis: ''
        });
      }
    }
    return result;
  }

  function renderPriceChipsHtml() {
    var html = '<div class="quick-chips">';
    for (var i = 0; i < state.db.cenik_ukonu.length; i++) {
      var c = state.db.cenik_ukonu[i];
      html +=
        '<button type="button" class="chip-btn" data-cenik-id="' +
        esc(c.id_ceniku) +
        '">+ ' +
        esc(c.nazev_ukonu) +
        ' (' +
        c.vychozi_hodiny +
        ' h)</button>';
    }
    html += '</div>';
    return html;
  }

  function bindPriceChips(parentEl, laborContainer) {
    if (!parentEl || !laborContainer) return;
    var chips = parentEl.querySelectorAll('.chip-btn[data-cenik-id]');
    for (var i = 0; i < chips.length; i++) {
      chips[i].addEventListener('click', function () {
        var cid = this.getAttribute('data-cenik-id');
        var item = Data.findById(state.db.cenik_ukonu, 'id_ceniku', cid);
        if (item) {
          appendLaborRow(laborContainer, {
            nazev_ukonu: item.nazev_ukonu,
            odpracovane_hodiny: item.vychozi_hodiny,
            hodinova_sazba: item.hodinova_sazba
          });
        }
      });
    }
  }

  function renderActionPanel(zakazka) {
    var meta = WF.getStepMeta(zakazka.workflow_krok);
    var krok = zakazka.workflow_krok;

    if (meta.isTerminal) {
      var platbaEnd = WF.getOrderPayment(state.db, zakazka.id_zakazky);
      return (
        '<div class="action-panel">' +
        '<div class="alert ' +
        (meta.isCancelledBranch ? 'alert-danger' : 'alert-success') +
        '" style="margin-bottom:0;">' +
        '<strong>' +
        esc(meta.label) +
        '</strong> — ' +
        (meta.isCancelledBranch
          ? 'Zakázka byla zrušena po odmítnutí cenové nabídky. Klíče i vozidlo byly vráceny zákazníkovi.'
          : 'Veškeré servisní úkony, fakturace i předání vozidla jsou kompletně dokončeny.') +
        (platbaEnd
          ? ' <button type="button" class="btn btn-secondary btn-sm" id="btn-open-invoice-modal" style="margin-left:8px;">Zobrazit fakturu (' +
            esc(platbaEnd.cislo_faktury) +
            ')</button>'
          : '') +
        '</div>' +
        '</div>'
      );
    }

    if (meta.role !== state.activeRole) {
      return (
        '<div class="action-panel">' +
        '<div class="readonly-notice">' +
        '<div>' +
        '<strong>Tento krok není v kompetenci role „' +
        esc(state.activeRole) +
        '“.</strong><br>' +
        'Aktuálně je na tahu role <strong>' +
        esc(meta.role) +
        '</strong>: ' +
        esc(meta.bpmnName) +
        '</div>' +
        '<button type="button" class="btn btn-secondary btn-sm" id="btn-switch-to-turn-role" data-target-role="' +
        esc(meta.role) +
        '">Přepnout do role ' +
        esc(meta.role) +
        '</button>' +
        '</div>' +
        '</div>'
      );
    }

    // Aktivní formulář přesně podle role a kroku
    var html = '<div class="action-panel"><div class="action-box" id="active-workflow-box">';

    if (krok === 'CEKA_NA_PRIJEM') {
      var veh = Data.findById(state.db.vozidla, 'id_vozidla', zakazka.id_vozidla);
      html +=
        '<h3>Příjem vozidla a založení zakázky v IS</h3>' +
        '<p class="action-help">Zákazník odeslal požadavek. Potvrďte převzetí klíčů a vozidla, zkontrolujte stav a rozhodněte bránu <em>Lze stanovit cenu?</em></p>' +
        '<div class="form-grid">' +
        '<label class="check-row"><input type="checkbox" id="intake-keys" checked> Klíče od vozidla převzaty (Převzít klíče od vozidla)</label>' +
        '<label class="check-row"><input type="checkbox" id="intake-vehicle" checked> Vozidlo převzato na dílnu (Převzít vozidlo)</label>' +
        '</div>' +
        '<div class="form-grid" style="margin-top:10px;">' +
        '<div class="form-group"><label>Aktuální stav tachometru (km)</label><input type="number" class="input" id="intake-odo" value="' +
        esc(veh ? veh.stav_tachometru : 0) +
        '"></div>' +
        '<div class="form-group"><label>Popis požadavku</label><input type="text" class="input" id="intake-desc" value="' +
        esc(zakazka.popis_pozadavku) +
        '"></div>' +
        '</div>' +
        '<div class="form-group"><label>Brána BPMN: Lze stanovit cenu rovnou?</label>' +
        '<div class="radio-cards">' +
        '<label class="radio-card"><input type="radio" name="intake-price-known" value="false" checked> <div><strong>Ne – nutná vstupní diagnostika</strong><div class="meta-sub">Předá se mechanikovi k určení závady a materiálu.</div></div></label>' +
        '<label class="radio-card"><input type="radio" name="intake-price-known" value="true"> <div><strong>Ano – stanovit cenu rovnou</strong><div class="meta-sub">Zadáte plánované úkony/díly a IS vygeneruje cenovou nabídku.</div></div></label>' +
        '</div></div>' +
        '<div id="intake-direct-quote-fields" class="hidden">' +
        '<div class="form-group"><label>Plánované servisní úkony (pro cenovou nabídku)</label>' +
        renderPriceChipsHtml() +
        '<div class="line-items-box" id="intake-labor-rows"></div>' +
        '<button type="button" class="btn btn-secondary btn-sm" id="btn-add-intake-labor">+ Přidat úkon</button></div>' +
        '<div class="form-group"><label>Plánovaný materiál ze skladu</label>' +
        '<div class="line-items-box" id="intake-mat-rows"></div>' +
        '<button type="button" class="btn btn-secondary btn-sm" id="btn-add-intake-mat">+ Přidat díl</button></div>' +
        '</div>' +
        '<div class="btn-row"><button type="button" class="btn btn-primary" id="btn-submit-intake">Založit zakázku v IS</button></div>';
    } else if (krok === 'CEKA_NA_DIAGNOSTIKU_VSTUPNI') {
      html +=
        '<h3>Vstupní diagnostika vozidla a specifikace materiálu</h3>' +
        '<p class="action-help">Proveďte vstupní diagnostiku, zapište zjištěnou závadu, potřebné díly a odhad práce. IS následně automaticky vytvoří cenovou nabídku.</p>' +
        '<div class="form-group"><label>Výsledek diagnostiky *</label>' +
        '<textarea class="textarea" id="diag-in-desc" placeholder="Např. Zjištěna vadná lambda sonda a opotřebené zapalovací svíčky..."></textarea></div>' +
        '<div class="form-group"><label>Potřebný servisní materiál ze skladu</label>' +
        '<div class="line-items-box" id="diag-in-mat-rows"></div>' +
        '<button type="button" class="btn btn-secondary btn-sm" id="btn-add-diag-in-mat">+ Přidat díl ze skladu</button></div>' +
        '<div class="form-group"><label>Odhadované servisní úkony (podklad pro cenovou nabídku)</label>' +
        renderPriceChipsHtml() +
        '<div class="line-items-box" id="diag-in-labor-rows"></div>' +
        '<button type="button" class="btn btn-secondary btn-sm" id="btn-add-diag-in-labor">+ Přidat úkon</button></div>' +
        '<div class="btn-row"><button type="button" class="btn btn-primary" id="btn-submit-diag-in">Zaznamenat diagnostiku a materiál → vytvořit nabídku v IS</button></div>';
    } else if (krok === 'PRIPRAVENA_NABIDKA') {
      html +=
        '<h3>Cenová nabídka připravena v IS</h3>' +
        '<p class="action-help">IS automaticky spočítal cenovou nabídku zakázky. Odešlete ji zákazníkovi ke schválení.</p>' +
        renderPriceBreakdownBox('Kalkulace cenové nabídky', zakazka.nabidka_rozpis) +
        '<div class="btn-row"><button type="button" class="btn btn-primary" id="btn-send-offer">Sdělit cenovou nabídku zákazníkovi</button></div>';
    } else if (krok === 'CEKA_NA_SCHVALENI_NABIDKY') {
      html +=
        '<h3>Rozhodnutí o cenové nabídce</h3>' +
        '<p class="action-help">Obdrželi jste cenovou nabídku ze servisu. Rozhodněte, zda s navrženou cenou opravy souhlasíte.</p>' +
        renderPriceBreakdownBox('Nabídka k odsouhlasení', zakazka.nabidka_rozpis) +
        '<div class="btn-row">' +
        '<button type="button" class="btn btn-success" id="btn-accept-offer">Přijmout cenovou nabídku</button>' +
        '<button type="button" class="btn btn-danger" id="btn-reject-offer">Odmítnout cenovou nabídku</button>' +
        '</div>';
    } else if (krok === 'NABIDKA_ODMITNUTA') {
      html +=
        '<h3>Zákazník odmítl cenovou nabídku</h3>' +
        '<p class="action-help">Zrušte zakázku v IS (bez rezervace skladu) a připravte vrácení klíčů a vozidla.</p>' +
        '<div class="btn-row"><button type="button" class="btn btn-danger" id="btn-cancel-order">Zrušit zakázku v IS</button></div>';
    } else if (krok === 'VRACENI_PO_ODMITNUTI') {
      html +=
        '<h3>Vrácení klíčů a vozidla po zrušení zakázky</h3>' +
        '<p class="action-help">Potvrďte fyzické vrácení klíčů i vozidla zákazníkovi pro ukončení procesu.</p>' +
        '<div class="form-grid">' +
        '<label class="check-row"><input type="checkbox" id="cancel-ret-keys"> Klíče vráceny zákazníkovi (Vrátit klíče)</label>' +
        '<label class="check-row"><input type="checkbox" id="cancel-ret-vehicle"> Vozidlo předáno zákazníkovi (Vrátit vozidlo)</label>' +
        '</div>' +
        '<div class="btn-row"><button type="button" class="btn btn-primary" id="btn-return-after-cancel">Potvrdit vrácení klíčů a vozidla</button></div>';
    } else if (krok === 'NABIDKA_SCHVALENA') {
      html +=
        '<h3>Zákazník schválil cenovou nabídku</h3>' +
        '<p class="action-help">Označte zakázku jako aktivní. IS automaticky ověří potřebu a dostupnost dílů na skladě, případně je zarezervuje nebo objedná u dodavatele.</p>' +
        '<div class="btn-row"><button type="button" class="btn btn-success" id="btn-activate-order">Označit zakázku v IS jako aktivní</button></div>';
    } else if (krok === 'CEKA_NA_DODANI_MATERIALU' || krok === 'MATERIAL_DORUCEN_K_NASKLADNENI') {
      var supOrders = WF.getOrderSupplierOrders(state.db, zakazka.id_zakazky, 'Odesláno');
      var undeliveredCount = 0;
      html +=
        '<h3>Objednávky u dodavatele a naskladnění materiálu</h3>' +
        '<p class="action-help">Chybějící díly byly automaticky objednány přes B2B rozhraní. Simulujte doručení zásilky od dodavatele a poté ji převezměte a naskladněte do IS.</p>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Objednávka</th><th>Díl</th><th>Dodavatel</th><th>Množství</th><th>Stav zásilky</th><th class="text-right">Akce</th></tr></thead><tbody>';
      for (var s = 0; s < supOrders.length; s++) {
        var o = supOrders[s];
        var mCard = Data.findById(state.db.servisni_material, 'id_materialu', o.id_materialu);
        var dod = Data.findById(state.db.dodavatele, 'id_dodavatele', o.id_dodavatele);
        if (!o.doruceno) undeliveredCount++;
        html +=
          '<tr>' +
          '<td class="mono">' +
          esc(o.id_objednavky) +
          '</td>' +
          '<td><strong>' +
          esc(mCard ? mCard.kod_dilu : '') +
          '</strong><div class="meta-sub">' +
          esc(mCard ? mCard.nazev : o.id_materialu) +
          '</div></td>' +
          '<td>' +
          esc(dod ? dod.nazev : o.id_dodavatele) +
          '</td>' +
          '<td><strong>' +
          o.mnozstvi +
          ' ks</strong></td>' +
          '<td>' +
          (o.doruceno
            ? '<span class="badge badge-uzavrena">Doručeno na příjem</span>'
            : '<span class="badge badge-aktivni">Na cestě (Odesláno)</span>') +
          '</td>' +
          '<td class="text-right">' +
          (!o.doruceno
            ? '<button type="button" class="btn btn-warning btn-sm btn-sim-delivery" data-obj-id="' +
              esc(o.id_objednavky) +
              '">Simulovat doručení zásilky</button>'
            : '<button type="button" class="btn btn-success btn-sm btn-stock-receive" data-obj-id="' +
              esc(o.id_objednavky) +
              '">Převzít, naskladnit a zapsat do IS</button>') +
          '</td></tr>';
      }
      html += '</tbody></table></div>';
      if (undeliveredCount > 1) {
        html +=
          '<div class="btn-row"><button type="button" class="btn btn-warning btn-sm" id="btn-sim-all-deliveries">Simulovat doručení všech zásilek</button></div>';
      }
    } else if (krok === 'MATERIAL_REZERVOVAN') {
      var resItems = WF.getOrderMaterials(state.db, zakazka.id_zakazky, 'Rezervováno');
      html +=
        '<h3>Materiál je rezervován na skladě</h3>' +
        '<p class="action-help">IS rezervoval potřebný materiál. Vyžádejte si jeho fyzické vydání od skladníka.</p>' +
        '<ul>';
      for (var rIdx = 0; rIdx < resItems.length; rIdx++) {
        var rMat = Data.findById(state.db.servisni_material, 'id_materialu', resItems[rIdx].id_materialu);
        html +=
          '<li><strong>' +
          esc(rMat ? rMat.kod_dilu + ' – ' + rMat.nazev : resItems[rIdx].id_materialu) +
          '</strong>: ' +
          resItems[rIdx].pozadovane_mnozstvi +
          ' ks</li>';
      }
      html +=
        '</ul>' +
        '<div class="btn-row"><button type="button" class="btn btn-primary" id="btn-request-issue">Vyžádat vydání servisního materiálu</button></div>';
    } else if (krok === 'CEKA_NA_VYDEJ_MATERIALU') {
      var reqItems = WF.getOrderMaterials(state.db, zakazka.id_zakazky, 'Rezervováno');
      html +=
        '<h3>Výdej a odpis materiálu ze skladu</h3>' +
        '<p class="action-help">Mechanik vyžádal rezervované díly. Fyzicky je vydejte a odepíšte ze skladové evidence na tuto zakázku.</p>' +
        '<ul>';
      for (var wIdx = 0; wIdx < reqItems.length; wIdx++) {
        var wMat = Data.findById(state.db.servisni_material, 'id_materialu', reqItems[wIdx].id_materialu);
        html +=
          '<li><strong>' +
          esc(wMat ? wMat.kod_dilu + ' – ' + wMat.nazev : reqItems[wIdx].id_materialu) +
          '</strong>: ' +
          reqItems[wIdx].pozadovane_mnozstvi +
          ' ks (skladem ' +
          (wMat ? wMat.mnozstvi_skladem : '?') +
          ' ks)</li>';
      }
      html +=
        '</ul>' +
        '<div class="btn-row"><button type="button" class="btn btn-success" id="btn-issue-writeoff">Vydat materiál a odepsat z IS</button></div>';
    } else if (krok === 'PRIPRAVENO_K_SERVISU') {
      html +=
        '<h3>Servis vozidla a zápis provedených úkonů do IS</h3>' +
        '<p class="action-help">Proveďte servisní práce na vozidle a zapište skutečně odpracované úkony (pro rychlý zápis lze převzít plánované úkony jedním kliknutím).</p>' +
        '<div class="btn-row" style="margin-top:0; margin-bottom:10px;">' +
        '<button type="button" class="btn btn-secondary btn-sm" id="btn-prefill-estimate">Načíst plánované úkony z odhadu</button>' +
        '</div>' +
        renderPriceChipsHtml() +
        '<div class="line-items-box" id="service-labor-rows"></div>' +
        '<button type="button" class="btn btn-secondary btn-sm" id="btn-add-service-labor">+ Přidat vlastní úkon</button>' +
        '<div class="btn-row"><button type="button" class="btn btn-primary" id="btn-submit-service-ops">Dokončit servis a zapsat úkony do IS</button></div>';
    } else if (krok === 'CEKA_NA_VYSTUPNI_DIAGNOSTIKU') {
      html +=
        '<h3>Výstupní kontrolní diagnostika</h3>' +
        '<p class="action-help">Otestujte vozidlo po opravě a rozhodněte bránu <em>Je vozidlo funkční?</em></p>' +
        '<div class="form-group"><label>Výsledek výstupní diagnostiky *</label>' +
        '<textarea class="textarea" id="diag-out-desc" placeholder="Popište výsledek výstupního testu a kontroly..."></textarea></div>' +
        '<div class="form-group"><label>Brána BPMN: Je vozidlo funkční?</label>' +
        '<div class="radio-cards">' +
        '<label class="radio-card"><input type="radio" name="diag-out-ok" value="true" checked> <div><strong>Ano – vozidlo je plně funkční</strong><div class="meta-sub">IS spočítá konečnou cenu, uzavře zakázku a vyzve zákazníka k platbě.</div></div></label>' +
        '<label class="radio-card"><input type="radio" name="diag-out-ok" value="false"> <div><strong>Ne – zjištěna další závada</strong><div class="meta-sub">Bude nutné zapsat dodatečný materiál a vyžádat souhlas s navýšením ceny.</div></div></label>' +
        '</div></div>' +
        '<div class="btn-row"><button type="button" class="btn btn-primary" id="btn-submit-diag-out">Zaznamenat výstupní diagnostiku do IS</button></div>';
    } else if (krok === 'CEKA_NA_DODATECNY_MATERIAL') {
      html +=
        '<h3>Zápis dodatečného materiálu a práce (smyčka navýšení ceny)</h3>' +
        '<p class="action-help">Výstupní kontrola odhalila další závadu. Zapište potřebný dodatečný materiál a případně odhad dodatečné práce. IS automaticky vypočítá navýšení ceny a odešle jej zákazníkovi.</p>' +
        '<div class="form-group"><label>Důvod dodatečné opravy</label>' +
        '<input type="text" class="input" id="extra-reason" placeholder="Např. Po výměně filtrů zjištěna netěsnost termostatu / vadný alternátor"></div>' +
        '<div class="form-group"><label>Dodatečný potřebný servisní materiál</label>' +
        '<div class="line-items-box" id="extra-mat-rows"></div>' +
        '<button type="button" class="btn btn-secondary btn-sm" id="btn-add-extra-mat">+ Přidat díl</button></div>' +
        '<div class="form-group"><label>Odhad dodatečných servisních úkonů</label>' +
        renderPriceChipsHtml() +
        '<div class="line-items-box" id="extra-labor-rows"></div>' +
        '<button type="button" class="btn btn-secondary btn-sm" id="btn-add-extra-labor">+ Přidat dodatečný úkon</button></div>' +
        '<div class="btn-row"><button type="button" class="btn btn-warning" id="btn-submit-extra-mat">Zapsat dodatečný materiál → vypočítat a odeslat navýšení</button></div>';
    } else if (krok === 'CEKA_NA_SCHVALENI_NAVYSENI') {
      var pend = zakazka.pending_navyseni || {};
      html +=
        '<h3>Odsouhlasení navýšení ceny opravy</h3>' +
        '<p class="action-help">Servis zjistil při výstupní kontrole dodatečnou závadu a pozastavil další práci do vašeho rozhodnutí.</p>' +
        '<div class="alert alert-warning"><strong>Důvod:</strong> ' +
        esc(pend.duvod || 'Dodatečná závada') +
        '<br><strong>Původní nabídka:</strong> ' +
        Data.formatCZK(zakazka.odhadovana_cena) +
        ' · <strong>Navýšení v tomto kroku:</strong> +' +
        Data.formatCZK(pend.celkem_s_dph) +
        '</div>' +
        renderPriceBreakdownBox('Rozpis navýšení ceny (+)', pend) +
        '<div class="btn-row">' +
        '<button type="button" class="btn btn-success" id="btn-accept-increase">Přijmout navýšení ceny (pokračovat v opravě)</button>' +
        '<button type="button" class="btn btn-danger" id="btn-reject-increase">Odmítnout navýšení (vyúčtovat dosud provedené práce)</button>' +
        '</div>';
    } else if (krok === 'CEKA_NA_VOLBU_PLATBY') {
      var platbaPay = WF.getOrderPayment(state.db, zakazka.id_zakazky);
      html +=
        '<h3>Zakázka uzavřena – volba způsobu platby a úhrada</h3>' +
        '<p class="action-help">Servis byl ukončen a IS vystavil konečné vyúčtování. Vyberte způsob úhrady.</p>';
      if (platbaPay && platbaPay.posledni_chyba) {
        html += '<div class="alert alert-danger"><strong>Platba nezdařena:</strong> ' + esc(platbaPay.posledni_chyba) + '</div>';
      }
      html +=
        renderPriceBreakdownBox('Konečné vyúčtování zakázky', zakazka.konecna_cena_rozpis) +
        '<div class="btn-row">' +
        '<button type="button" class="btn btn-primary" id="btn-pay-invoice-view">Zobrazit fakturu (' +
        esc(platbaPay ? platbaPay.cislo_faktury : '') +
        ') a zaplatit bezhotovostně</button>' +
        '<button type="button" class="btn btn-secondary" id="btn-pay-cash-choose">Zvolit platbu hotově na pokladně</button>' +
        '</div>';
    } else if (krok === 'CEKA_NA_HOTOVOST_TECHNIKEM') {
      var platbaCash = WF.getOrderPayment(state.db, zakazka.id_zakazky);
      html +=
        '<h3>Potvrzení přijetí platby v hotovosti</h3>' +
        '<p class="action-help">Zákazník zvolil platbu hotově. Po převzetí hotovosti ve výši <strong>' +
        Data.formatCZK(platbaCash ? platbaCash.castka : zakazka.konecna_cena) +
        '</strong> potvrďte úhradu v IS.</p>' +
        '<div class="btn-row">' +
        '<button type="button" class="btn btn-success" id="btn-confirm-cash">Potvrdit přijetí platby v hotovosti</button>' +
        (platbaCash
          ? '<button type="button" class="btn btn-secondary" id="btn-open-invoice-modal">Zobrazit doklad (' +
            esc(platbaCash.cislo_faktury) +
            ')</button>'
          : '') +
        '</div>';
    } else if (krok === 'ZAPLACENO_CEKA_NA_VYDEJ') {
      var platbaDone = WF.getOrderPayment(state.db, zakazka.id_zakazky);
      html +=
        '<h3>Předání zaplaceného vozidla a klíčů zákazníkovi</h3>' +
        '<p class="action-help">Úhrada zakázky byla potvrzena (' +
        esc(platbaDone ? platbaDone.zpusob_platby + ' · ' + Data.formatDateTime(platbaDone.datum_uhrady) : 'Zaplaceno') +
        '). Potvrďte předání klíčů a vozidla.</p>' +
        '<div class="form-grid">' +
        '<label class="check-row"><input type="checkbox" id="handover-keys"> Klíče vráceny zákazníkovi (Vrátit klíče)</label>' +
        '<label class="check-row"><input type="checkbox" id="handover-vehicle"> Vozidlo předáno zákazníkovi (Vrátit vozidlo)</label>' +
        '</div>' +
        '<div class="btn-row">' +
        '<button type="button" class="btn btn-success" id="btn-handover-complete">Potvrdit vrácení klíčů a vozidla (konec procesu)</button>' +
        (platbaDone
          ? '<button type="button" class="btn btn-secondary" id="btn-open-invoice-modal">Zobrazit fakturu (' +
            esc(platbaDone.cislo_faktury) +
            ')</button>'
          : '') +
        '</div>';
    }

    html += '</div></div>';
    return html;
  }

  function bindActionPanelEvents(zakazka) {
    on('btn-switch-to-turn-role', 'click', function () {
      var target = this.getAttribute('data-target-role');
      if (target && ROLE_TABS.indexOf(target) !== -1) {
        state.activeRole = target;
        state.activeView = target;
        render();
      }
    });

    on('btn-open-invoice-modal', 'click', function () {
      openInvoiceModal(zakazka.id_zakazky, false);
    });

    // Pokud je zakázka ukončena nebo je na tahu jiná role, akční formulář v DOM není vykreslen
    var meta = WF.getStepMeta(zakazka.workflow_krok);
    if (meta.isTerminal || meta.role !== state.activeRole) {
      return;
    }

    var krok = zakazka.workflow_krok;

    if (krok === 'CEKA_NA_PRIJEM') {
      var laborBox = document.getElementById('intake-labor-rows');
      var matBox = document.getElementById('intake-mat-rows');
      var directFields = document.getElementById('intake-direct-quote-fields');
      var radios = document.querySelectorAll('input[name="intake-price-known"]');

      bindPriceChips(document.getElementById('active-workflow-box'), laborBox);
      on('btn-add-intake-labor', 'click', function () {
        appendLaborRow(laborBox);
      });
      on('btn-add-intake-mat', 'click', function () {
        appendMaterialRow(matBox);
      });

      for (var i = 0; i < radios.length; i++) {
        radios[i].addEventListener('change', function () {
          var yes = this.value === 'true';
          if (directFields) {
            if (yes) {
              directFields.classList.remove('hidden');
              if (laborBox && laborBox.children.length === 0) appendLaborRow(laborBox);
            } else {
              directFields.classList.add('hidden');
            }
          }
        });
      }

      on('btn-submit-intake', 'click', function () {
        try {
          var checkedRadio = document.querySelector('input[name="intake-price-known"]:checked');
          var yes = checkedRadio ? checkedRadio.value === 'true' : false;
          WF.technicianIntakeOrder(state.db, state.activeRole, {
            id_zakazky: zakazka.id_zakazky,
            klice_prevzaty: document.getElementById('intake-keys').checked,
            vozidlo_prevzato: document.getElementById('intake-vehicle').checked,
            stav_tachometru: document.getElementById('intake-odo').value,
            popis_pozadavku: document.getElementById('intake-desc').value,
            lze_stanovit_cenu: yes,
            odhad_prace: yes ? readLaborRows(laborBox) : [],
            materialy: yes ? readMaterialRows(matBox) : []
          });
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
        showToast('Zakázka ' + zakazka.cislo_zakazky + ' založena v IS.', 'success');
        render();
      });
    } else if (krok === 'CEKA_NA_DIAGNOSTIKU_VSTUPNI') {
      var dMatBox = document.getElementById('diag-in-mat-rows');
      var dLaborBox = document.getElementById('diag-in-labor-rows');
      appendMaterialRow(dMatBox);
      appendLaborRow(dLaborBox, {
        nazev_ukonu: 'Počítačová diagnostika OBD-II a kontrola závad',
        odpracovane_hodiny: 0.5,
        hodinova_sazba: 950
      });
      bindPriceChips(document.getElementById('active-workflow-box'), dLaborBox);
      on('btn-add-diag-in-mat', 'click', function () {
        appendMaterialRow(dMatBox);
      });
      on('btn-add-diag-in-labor', 'click', function () {
        appendLaborRow(dLaborBox);
      });
      on('btn-submit-diag-in', 'click', function () {
        try {
          WF.mechanicSubmitInitialDiagnostics(state.db, state.activeRole, zakazka.id_zakazky, {
            vysledek_popis: document.getElementById('diag-in-desc').value,
            materialy: readMaterialRows(dMatBox),
            odhad_prace: readLaborRows(dLaborBox)
          });
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
        showToast('Diagnostika zapsána a IS vytvořil cenovou nabídku.', 'success');
        render();
      });
    } else if (krok === 'PRIPRAVENA_NABIDKA') {
      on('btn-send-offer', 'click', function () {
        try {
          WF.technicianSendOffer(state.db, state.activeRole, zakazka.id_zakazky);
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
        showToast('Cenová nabídka byla odeslána zákazníkovi.', 'success');
        render();
      });
    } else if (krok === 'CEKA_NA_SCHVALENI_NABIDKY') {
      on('btn-accept-offer', 'click', function () {
        try {
          WF.customerDecideOffer(state.db, state.activeRole, zakazka.id_zakazky, true);
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
        showToast('Cenová nabídka přijata.', 'success');
        render();
      });
      on('btn-reject-offer', 'click', function () {
        try {
          WF.customerDecideOffer(state.db, state.activeRole, zakazka.id_zakazky, false);
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
        showToast('Cenová nabídka odmítnuta. Technik zakázku zruší a vrátí vozidlo.', 'warning');
        render();
      });
    } else if (krok === 'NABIDKA_ODMITNUTA') {
      on('btn-cancel-order', 'click', function () {
        try {
          WF.technicianCancelOrder(state.db, state.activeRole, zakazka.id_zakazky);
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
        showToast('Zakázka zrušena v IS.', 'warning');
        render();
      });
    } else if (krok === 'VRACENI_PO_ODMITNUTI') {
      on('btn-return-after-cancel', 'click', function () {
        try {
          WF.technicianReturnAfterCancel(
            state.db,
            state.activeRole,
            zakazka.id_zakazky,
            document.getElementById('cancel-ret-keys').checked,
            document.getElementById('cancel-ret-vehicle').checked
          );
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
        showToast('Klíče a vozidlo vráceny zákazníkovi. Proces ukončen.', 'success');
        render();
      });
    } else if (krok === 'NABIDKA_SCHVALENA') {
      on('btn-activate-order', 'click', function () {
        var updated;
        try {
          updated = WF.technicianActivateOrder(state.db, state.activeRole, zakazka.id_zakazky);
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
        var nextMeta = WF.getStepMeta(updated.workflow_krok);
        showToast('Zakázka aktivována → ' + nextMeta.label, 'success');
        render();
      });
    } else if (krok === 'CEKA_NA_DODANI_MATERIALU' || krok === 'MATERIAL_DORUCEN_K_NASKLADNENI') {
      var simBtns = document.querySelectorAll('.btn-sim-delivery');
      for (var sb = 0; sb < simBtns.length; sb++) {
        simBtns[sb].addEventListener('click', function () {
          var oid = this.getAttribute('data-obj-id');
          try {
            WF.stockSimulateDelivery(state.db, state.activeRole, zakazka.id_zakazky, oid);
          } catch (err) {
            showToast(err.message, 'error');
            return;
          }
          showToast('Zásilka ' + oid + ' doručena na příjem skladu.', 'success');
          render();
        });
      }
      on('btn-sim-all-deliveries', 'click', function () {
        try {
          WF.stockSimulateDelivery(state.db, state.activeRole, zakazka.id_zakazky, null);
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
        showToast('Všechny zásilky zakázky doručeny na příjem.', 'success');
        render();
      });
      var recBtns = document.querySelectorAll('.btn-stock-receive');
      for (var rb = 0; rb < recBtns.length; rb++) {
        recBtns[rb].addEventListener('click', function () {
          var oid = this.getAttribute('data-obj-id');
          var updated;
          try {
            updated = WF.stockReceiveAndStore(state.db, state.activeRole, zakazka.id_zakazky, oid);
          } catch (err) {
            showToast(err.message, 'error');
            return;
          }
          showToast('Naskladněno do IS. Stav: ' + WF.getStepMeta(updated.workflow_krok).label, 'success');
          render();
        });
      }
    } else if (krok === 'MATERIAL_REZERVOVAN') {
      on('btn-request-issue', 'click', function () {
        try {
          WF.mechanicRequestMaterialIssue(state.db, state.activeRole, zakazka.id_zakazky);
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
        showToast('Požadavek na vydání materiálu odeslán skladníkovi.', 'success');
        render();
      });
    } else if (krok === 'CEKA_NA_VYDEJ_MATERIALU') {
      on('btn-issue-writeoff', 'click', function () {
        try {
          WF.stockIssueAndWriteOff(state.db, state.activeRole, zakazka.id_zakazky);
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
        showToast('Materiál vydán a odepsán ze skladu na zakázku.', 'success');
        render();
      });
    } else if (krok === 'PRIPRAVENO_K_SERVISU') {
      var sLaborBox = document.getElementById('service-labor-rows');
      var estList = zakazka.odhad_prace || [];
      if (estList.length > 0 && zakazka.smycka_navyseni === 0) {
        for (var eIdx = 0; eIdx < estList.length; eIdx++) {
          appendLaborRow(sLaborBox, estList[eIdx]);
        }
      } else {
        appendLaborRow(sLaborBox);
      }

      bindPriceChips(document.getElementById('active-workflow-box'), sLaborBox);
      on('btn-add-service-labor', 'click', function () {
        appendLaborRow(sLaborBox);
      });
      on('btn-prefill-estimate', 'click', function () {
        if (!sLaborBox) return;
        sLaborBox.innerHTML = '';
        if (estList.length === 0) {
          appendLaborRow(sLaborBox);
          showToast('U zakázky není uložen žádný předběžný odhad úkonů.', 'warning');
          return;
        }
        for (var idx = 0; idx < estList.length; idx++) {
          appendLaborRow(sLaborBox, estList[idx]);
        }
        showToast('Úkony předvyplněny z odhadu.', 'info');
      });
      on('btn-submit-service-ops', 'click', function () {
        try {
          WF.mechanicRecordServiceOperations(state.db, state.activeRole, zakazka.id_zakazky, readLaborRows(sLaborBox));
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
        showToast('Provedené úkony zapsány. Následuje výstupní diagnostika.', 'success');
        render();
      });
    } else if (krok === 'CEKA_NA_VYSTUPNI_DIAGNOSTIKU') {
      on('btn-submit-diag-out', 'click', function () {
        var checkedOk = document.querySelector('input[name="diag-out-ok"]:checked');
        var isOk = checkedOk ? checkedOk.value === 'true' : true;
        try {
          WF.mechanicSubmitOutputDiagnostics(state.db, state.activeRole, zakazka.id_zakazky, {
            vysledek_popis: document.getElementById('diag-out-desc').value,
            je_vozidlo_funkcni: isOk
          });
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
        showToast(
          isOk
            ? 'Vozidlo funkční. Zakázka uzavřena a zákazník vyzván k úhradě.'
            : 'Vozidlo nefunkční. Zapište dodatečný materiál.',
          isOk ? 'success' : 'warning'
        );
        render();
      });
    } else if (krok === 'CEKA_NA_DODATECNY_MATERIAL') {
      var exMatBox = document.getElementById('extra-mat-rows');
      var exLaborBox = document.getElementById('extra-labor-rows');
      appendMaterialRow(exMatBox);
      appendLaborRow(exLaborBox, { nazev_ukonu: 'Dodatečná oprava po výstupní kontrole', odpracovane_hodiny: 1, hodinova_sazba: 1050 });
      bindPriceChips(document.getElementById('active-workflow-box'), exLaborBox);
      on('btn-add-extra-mat', 'click', function () {
        appendMaterialRow(exMatBox);
      });
      on('btn-add-extra-labor', 'click', function () {
        appendLaborRow(exLaborBox);
      });
      on('btn-submit-extra-mat', 'click', function () {
        try {
          WF.mechanicRecordAdditionalMaterial(state.db, state.activeRole, zakazka.id_zakazky, {
            duvod: document.getElementById('extra-reason').value,
            materialy: readMaterialRows(exMatBox),
            odhad_prace: readLaborRows(exLaborBox)
          });
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
        showToast('Navýšení ceny vypočítáno a odesláno zákazníkovi k odsouhlasení.', 'warning');
        render();
      });
    } else if (krok === 'CEKA_NA_SCHVALENI_NAVYSENI') {
      on('btn-accept-increase', 'click', function () {
        var updated;
        try {
          updated = WF.customerDecideIncrease(state.db, state.activeRole, zakazka.id_zakazky, true);
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
        showToast('Navýšení schváleno → ' + WF.getStepMeta(updated.workflow_krok).label, 'success');
        render();
      });
      on('btn-reject-increase', 'click', function () {
        try {
          WF.customerDecideIncrease(state.db, state.activeRole, zakazka.id_zakazky, false);
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
        showToast('Navýšení odmítnuto. Zakázka vyúčtována za dosud provedené práce.', 'warning');
        render();
      });
    } else if (krok === 'CEKA_NA_VOLBU_PLATBY') {
      on('btn-pay-invoice-view', 'click', function () {
        openInvoiceModal(zakazka.id_zakazky, true);
      });
      on('btn-pay-cash-choose', 'click', function () {
        try {
          WF.customerProcessPayment(state.db, state.activeRole, zakazka.id_zakazky, 'Hotově', false);
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
        showToast('Zvolena platba hotově. Přijímací technik potvrdí převzetí hotovosti.', 'info');
        render();
      });
    } else if (krok === 'CEKA_NA_HOTOVOST_TECHNIKEM') {
      on('btn-confirm-cash', 'click', function () {
        try {
          WF.technicianConfirmCashPayment(state.db, state.activeRole, zakazka.id_zakazky);
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
        showToast('Platba v hotovosti potvrzena. Můžete vydat vozidlo.', 'success');
        render();
      });
    } else if (krok === 'ZAPLACENO_CEKA_NA_VYDEJ') {
      on('btn-handover-complete', 'click', function () {
        try {
          WF.technicianHandoverCompletedOrder(
            state.db,
            state.activeRole,
            zakazka.id_zakazky,
            document.getElementById('handover-keys').checked,
            document.getElementById('handover-vehicle').checked
          );
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
        showToast('Zaplacené vozidlo vyzvednuto. Zakázka dokončena!', 'success');
        render();
      });
    }
  }

  function renderOrderDetail(zakazka) {
    if (!zakazka) {
      return (
        '<div class="card"><div class="empty-state">' +
        '<strong>Vyberte zakázku ze seznamu vlevo</strong>' +
        '<span>Nebo založte novou servisní zakázku / požadavek.</span>' +
        '</div></div>'
      );
    }

    var cust = Data.findById(state.db.zakaznici, 'id_zakaznika', zakazka.id_zakaznika);
    var veh = Data.findById(state.db.vozidla, 'id_vozidla', zakazka.id_vozidla);
    var platba = WF.getOrderPayment(state.db, zakazka.id_zakazky);
    var diags = [];
    for (var d = 0; d < state.db.diagnostiky.length; d++) {
      if (state.db.diagnostiky[d].id_zakazky === zakazka.id_zakazky) diags.push(state.db.diagnostiky[d]);
    }
    var ukony = [];
    for (var u = 0; u < state.db.servisni_ukony.length; u++) {
      if (state.db.servisni_ukony[u].id_zakazky === zakazka.id_zakazky) ukony.push(state.db.servisni_ukony[u]);
    }
    var polozky = WF.getOrderMaterials(state.db, zakazka.id_zakazky);
    var objednavky = WF.getOrderSupplierOrders(state.db, zakazka.id_zakazky);
    var msgs = [];
    for (var m = 0; m < state.db.zpravy.length; m++) {
      if (state.db.zpravy[m].id_zakazky === zakazka.id_zakazky) msgs.push(state.db.zpravy[m]);
    }
    var logs = [];
    for (var l = 0; l < state.db.audit_log.length; l++) {
      if (state.db.audit_log[l].id_zakazky === zakazka.id_zakazky) logs.push(state.db.audit_log[l]);
    }

    var payBadge = '<span class="badge badge-neutral">Neúčtováno</span>';
    if (platba) {
      payBadge =
        platba.stav_platby === 'Zaplaceno'
          ? '<span class="badge badge-uzavrena">Zaplaceno (' + esc(platba.zpusob_platby) + ')</span>'
          : '<span class="badge badge-aktivni">Čeká na úhradu' +
            (platba.zpusob_platby ? ' (' + esc(platba.zpusob_platby) + ')' : '') +
            '</span>';
    }

    var html = '<div class="card">';

    // Hlavička
    html +=
      '<div class="detail-header">' +
      '<div>' +
      '<h2 class="detail-title">' +
      '<span>' +
      esc(zakazka.cislo_zakazky) +
      '</span>' +
      orderStatusBadge(zakazka.stav) +
      payBadge +
      '</h2>' +
      '<div class="meta-sub">' +
      esc(zakazka.popis_pozadavku) +
      '</div>' +
      '</div>' +
      '<div style="text-align:right;">' +
      '<div class="meta-label">Přijato</div>' +
      '<div class="meta-value">' +
      esc(Data.formatDateTime(zakazka.datum_prijeti)) +
      '</div>' +
      (zakazka.datum_uzavreni
        ? '<div class="meta-sub">Uzavřeno: ' + esc(Data.formatDateTime(zakazka.datum_uzavreni)) + '</div>'
        : '') +
      '</div>' +
      '</div>';

    // Meta karty (Zákazník, Vozidlo, Ceny, Fyzický stav)
    html +=
      '<div class="detail-meta-grid">' +
      '<div class="meta-box">' +
      '<div class="meta-label">Zákazník</div>' +
      '<div class="meta-value">' +
      esc(cust ? cust.jmeno + ' ' + cust.prijmeni : '—') +
      '</div>' +
      '<div class="meta-sub">' +
      esc(cust ? cust.telefon + ' · ' + cust.email : '') +
      '</div>' +
      '<div class="meta-sub">' +
      esc(cust ? cust.fakturacni_udaje : '') +
      '</div>' +
      '</div>' +
      '<div class="meta-box">' +
      '<div class="meta-label">Vozidlo</div>' +
      '<div class="meta-value">' +
      esc(veh ? veh.znacka + ' ' + veh.model + ' (' + veh.rok_vyroby + ')' : '—') +
      '</div>' +
      '<div class="meta-sub">SPZ: <strong>' +
      esc(veh ? veh.spz : '—') +
      '</strong> · Tachometr: ' +
      (veh ? Number(veh.stav_tachometru).toLocaleString('cs-CZ') + ' km' : '—') +
      '</div>' +
      '<div class="meta-sub mono">VIN: ' +
      esc(veh ? veh.vin || '—' : '—') +
      '</div>' +
      '</div>' +
      '<div class="meta-box">' +
      '<div class="meta-label">Finanční přehled (s DPH)</div>' +
      '<div class="meta-value">Nabídka: ' +
      (zakazka.odhadovana_cena > 0 ? Data.formatCZK(zakazka.odhadovana_cena) : 'Čeká na kalkulaci') +
      '</div>' +
      '<div class="meta-sub">Schválené navýšení: ' +
      Data.formatCZK(zakazka.navyseni_ceny) +
      '</div>' +
      '<div class="meta-sub"><strong>Konečná cena: ' +
      (zakazka.konecna_cena > 0 ? Data.formatCZK(zakazka.konecna_cena) : '—') +
      '</strong></div>' +
      '</div>' +
      '<div class="meta-box">' +
      '<div class="meta-label">Klíče & vozidlo</div>' +
      '<div class="meta-value">Převzato: ' +
      (zakazka.klice_prevzaty && zakazka.vozidlo_prevzato ? 'Ano (klíče i vůz)' : 'Zatím nepřevzato') +
      '</div>' +
      '<div class="meta-sub">Vráceno: ' +
      (zakazka.klice_vraceny && zakazka.vozidlo_vraceno ? 'Ano (předáno zákazníkovi)' : 'V servisu') +
      '</div>' +
      (platba
        ? '<div class="meta-sub">Doklad: <strong>' + esc(platba.cislo_faktury) + '</strong></div>'
        : '') +
      '</div>' +
      '</div>';

    // Stepper
    html += renderStepper(zakazka);

    // Aktivní akce
    html += renderActionPanel(zakazka);

    // Sub-záložky detailu
    html +=
      '<div class="detail-tabs">' +
      '<button type="button" class="detail-tab-btn ' +
      (state.detailSubTab === 'prehled' ? 'active' : '') +
      '" data-subtab="prehled">Diagnostika, materiál a úkony</button>' +
      '<button type="button" class="detail-tab-btn ' +
      (state.detailSubTab === 'zpravy' ? 'active' : '') +
      '" data-subtab="zpravy">Zprávy BPMN (' +
      msgs.length +
      ')</button>' +
      '<button type="button" class="detail-tab-btn ' +
      (state.detailSubTab === 'audit' ? 'active' : '') +
      '" data-subtab="audit">Auditní log zakázky (' +
      logs.length +
      ')</button>' +
      '</div>';

    html += '<div class="detail-tab-content">';

    if (state.detailSubTab === 'prehled') {
      // Diagnostiky
      html += '<h4 style="margin:0 0 8px 0;">Záznamy diagnostiky (' + diags.length + ')</h4>';
      if (diags.length === 0) {
        html += '<p class="meta-sub" style="margin-bottom:14px;">Zatím nebyla zapsána žádná diagnostika.</p>';
      } else {
        html += '<div class="table-wrap" style="margin-bottom:16px;"><table class="data-table"><thead><tr><th>Typ</th><th>Datum a čas</th><th>Výsledek</th><th>Funkční?</th></tr></thead><tbody>';
        for (var i = 0; i < diags.length; i++) {
          var dg = diags[i];
          html +=
            '<tr>' +
            '<td><span class="badge ' +
            (dg.typ === 'Vstupní' ? 'badge-nova' : 'badge-purple') +
            '">' +
            esc(dg.typ) +
            '</span></td>' +
            '<td>' +
            esc(Data.formatDateTime(dg.datum_cas)) +
            '</td>' +
            '<td>' +
            esc(dg.vysledek_popis) +
            '</td>' +
            '<td>' +
            (dg.typ === 'Výstupní'
              ? dg.je_vozidlo_funkcni
                ? '<span class="badge badge-uzavrena">Ano</span>'
                : '<span class="badge badge-zrusena">Ne</span>'
              : '—') +
            '</td></tr>';
        }
        html += '</tbody></table></div>';
      }

      // Materiál zakázky
      html += '<h4 style="margin:0 0 8px 0;">Položky servisního materiálu (' + polozky.length + ')</h4>';
      if (polozky.length === 0) {
        html += '<p class="meta-sub" style="margin-bottom:14px;">K zakázce není přiřazen žádný materiál.</p>';
      } else {
        html += '<div class="table-wrap" style="margin-bottom:16px;"><table class="data-table"><thead><tr><th>Kód a název</th><th>Vlna</th><th>Množství</th><th>Jedn. cena bez DPH</th><th>Celkem bez DPH</th><th>Stav</th></tr></thead><tbody>';
        for (var j = 0; j < polozky.length; j++) {
          var pol = polozky[j];
          var mat = Data.findById(state.db.servisni_material, 'id_materialu', pol.id_materialu);
          var stBadge = 'badge-neutral';
          if (pol.stav === 'Rezervováno') stBadge = 'badge-aktivni';
          if (pol.stav === 'Odepsáno') stBadge = 'badge-uzavrena';
          if (pol.stav === 'Zrušeno') stBadge = 'badge-zrusena';
          if (pol.stav === 'Požadováno') stBadge = 'badge-nova';
          html +=
            '<tr>' +
            '<td><strong>' +
            esc(mat ? mat.kod_dilu : pol.id_materialu) +
            '</strong> · ' +
            esc(mat ? mat.nazev : '') +
            '</td>' +
            '<td>#' +
            esc(pol.vlna || 1) +
            '</td>' +
            '<td>' +
            pol.pozadovane_mnozstvi +
            ' ks</td>' +
            '<td>' +
            Data.formatCZK(pol.jednotkova_cena) +
            '</td>' +
            '<td>' +
            Data.formatCZK(pol.jednotkova_cena * pol.pozadovane_mnozstvi) +
            '</td>' +
            '<td><span class="badge ' +
            stBadge +
            '">' +
            esc(pol.stav) +
            '</span></td></tr>';
        }
        html += '</tbody></table></div>';
      }

      // Objednávky dodavateli k zakázce
      if (objednavky.length > 0) {
        html += '<h4 style="margin:0 0 8px 0;">Objednávky u dodavatele (' + objednavky.length + ')</h4>';
        html += '<div class="table-wrap" style="margin-bottom:16px;"><table class="data-table"><thead><tr><th>ID</th><th>Díl</th><th>Dodavatel</th><th>Ks</th><th>Objednáno</th><th>Stav</th></tr></thead><tbody>';
        for (var oi = 0; oi < objednavky.length; oi++) {
          var obj = objednavky[oi];
          var oMat = Data.findById(state.db.servisni_material, 'id_materialu', obj.id_materialu);
          var oDod = Data.findById(state.db.dodavatele, 'id_dodavatele', obj.id_dodavatele);
          html +=
            '<tr><td class="mono">' +
            esc(obj.id_objednavky) +
            '</td><td>' +
            esc(oMat ? oMat.kod_dilu + ' – ' + oMat.nazev : obj.id_materialu) +
            '</td><td>' +
            esc(oDod ? oDod.nazev : obj.id_dodavatele) +
            '</td><td>' +
            obj.mnozstvi +
            ' ks</td><td>' +
            esc(Data.formatDateTime(obj.datum_objednani)) +
            '</td><td><span class="badge ' +
            (obj.stav === 'Dodáno' ? 'badge-uzavrena' : 'badge-aktivni') +
            '">' +
            esc(obj.stav) +
            (obj.stav === 'Odesláno' && obj.doruceno ? ' (Doručeno na příjem)' : '') +
            '</span></td></tr>';
        }
        html += '</tbody></table></div>';
      }

      // Provedené servisní úkony
      html += '<h4 style="margin:0 0 8px 0;">Provedené servisní úkony (' + ukony.length + ')</h4>';
      if (ukony.length === 0) {
        html += '<p class="meta-sub" style="margin-bottom:14px;">Zatím nebyly zapsány žádné skutečně provedené servisní úkony.</p>';
      } else {
        html += '<div class="table-wrap" style="margin-bottom:16px;"><table class="data-table"><thead><tr><th>Úkon</th><th>Hodiny</th><th>Sazba</th><th>Cena bez DPH</th></tr></thead><tbody>';
        for (var ui = 0; ui < ukony.length; ui++) {
          var uk = ukony[ui];
          html +=
            '<tr><td><strong>' +
            esc(uk.nazev_ukonu) +
            '</strong>' +
            (uk.popis ? '<div class="meta-sub">' + esc(uk.popis) + '</div>' : '') +
            '</td><td>' +
            uk.odpracovane_hodiny +
            ' h</td><td>' +
            Data.formatCZK(uk.hodinova_sazba) +
            '/h</td><td><strong>' +
            Data.formatCZK(uk.cena_celkem) +
            '</strong></td></tr>';
        }
        html += '</tbody></table></div>';
      }

      if (zakazka.konecna_cena_rozpis) {
        html += renderPriceBreakdownBox('Konečné vyúčtování zakázky', zakazka.konecna_cena_rozpis);
      } else if (zakazka.nabidka_rozpis) {
        html += renderPriceBreakdownBox('Původní cenová nabídka', zakazka.nabidka_rozpis);
      }
    } else if (state.detailSubTab === 'zpravy') {
      if (msgs.length === 0) {
        html += '<p class="meta-sub">K této zakázce nebyly zatím odeslány žádné BPMN zprávy.</p>';
      } else {
        for (var mi = msgs.length - 1; mi >= 0; mi--) {
          var ms = msgs[mi];
          html +=
            '<div class="msg-card">' +
            '<div class="timeline-top">' +
            '<span class="badge badge-purple">' +
            esc(ms.nazev_toku) +
            '</span>' +
            '<span class="timeline-meta">' +
            esc(ms.odesilatel) +
            ' → ' +
            esc(ms.prijemce) +
            ' · ' +
            esc(Data.formatDateTime(ms.datum_cas)) +
            '</span>' +
            '</div>' +
            '<div>' +
            esc(ms.obsah) +
            '</div>' +
            '</div>';
        }
      }
    } else if (state.detailSubTab === 'audit') {
      if (logs.length === 0) {
        html += '<p class="meta-sub">Auditní log zakázky je prázdný.</p>';
      } else {
        html += '<div class="timeline">';
        for (var li = logs.length - 1; li >= 0; li--) {
          var lg = logs[li];
          var tCls = 'type-user';
          if (lg.typ_kroku === 'Service Task') tCls = 'type-service';
          else if (lg.typ_kroku === 'Manual Task') tCls = 'type-manual';
          else if (lg.typ_kroku === 'Send Task') tCls = 'type-send';
          else if (lg.typ_kroku === 'Gateway') tCls = 'type-gateway';

          html +=
            '<div class="timeline-item ' +
            tCls +
            '">' +
            '<div class="timeline-top">' +
            '<div>' +
            stepTypeBadge(lg.typ_kroku) +
            ' <span class="timeline-action">' +
            esc(lg.akce) +
            '</span></div>' +
            '<span class="timeline-meta mono">' +
            esc(lg.bpmn_id) +
            ' · ' +
            esc(Data.formatDateTime(lg.datum_cas)) +
            '</span>' +
            '</div>' +
            '<div class="timeline-detail">' +
            esc(lg.detail) +
            '</div>' +
            '<div class="timeline-meta" style="margin-top:4px;">Uživatel: <strong>' +
            esc(lg.uzivatel) +
            '</strong>' +
            (lg.novy_krok
              ? ' · Přechod: <span class="mono">' +
                esc(lg.predchozi_krok || 'START') +
                ' → ' +
                esc(lg.novy_krok) +
                '</span>'
              : '') +
            '</div>' +
            '</div>';
        }
        html += '</div>';
      }
    }

    html += '</div></div>';
    return html;
  }

  function renderRoleWorkspace() {
    ensureValidSelectedOrder();
    var activeTasks = getActiveTasksForRole(state.activeRole);
    var otherOrders = getOtherOrdersForRole(state.activeRole);
    var selectedOrder = state.selectedOrderId
      ? Data.findById(state.db.zakazky, 'id_zakazky', state.selectedOrderId)
      : null;

    var leftHtml = '<div class="queue-col">';

    leftHtml +=
      '<div class="card queue-section">' +
      '<div class="card-header">' +
      '<h2 class="card-title">Aktivní úkoly: ' +
      esc(state.activeRole) +
      '</h2>' +
      '<span class="badge badge-nova">' +
      activeTasks.length +
      '</span>' +
      '</div>' +
      '<div class="queue-list">';

    if (activeTasks.length === 0) {
      leftHtml +=
        '<div class="empty-state">' +
        '<strong>Žádné čekající úkoly</strong>' +
        '<span>Pro roli „' +
        esc(state.activeRole) +
        '“ momentálně nečeká žádná zakázka na akci.</span>' +
        '</div>';
    } else {
      for (var i = 0; i < activeTasks.length; i++) {
        leftHtml += renderOrderCard(activeTasks[i], false);
      }
    }
    leftHtml += '</div></div>';

    // Přehled ostatních zakázek (jen pro čtení)
    leftHtml +=
      '<div class="card queue-section">' +
      '<div class="card-header">' +
      '<h2 class="card-title">' +
      (state.activeRole === ROLES.ZAKAZNIK ? 'Sledování zakázek v servisu' : 'Ostatní zakázky (jen čtení)') +
      '</h2>' +
      '<button type="button" class="btn btn-secondary btn-sm" id="btn-toggle-readonly">' +
      (state.showReadonlyOrders ? 'Skrýt (' + otherOrders.length + ')' : 'Zobrazit (' + otherOrders.length + ')') +
      '</button>' +
      '</div>';

    if (state.showReadonlyOrders) {
      leftHtml += '<div class="queue-list">';
      if (otherOrders.length === 0) {
        leftHtml += '<div class="empty-state"><span>Žádné další zakázky.</span></div>';
      } else {
        for (var j = 0; j < otherOrders.length; j++) {
          leftHtml += renderOrderCard(otherOrders[j], true);
        }
      }
      leftHtml += '</div>';
    }
    leftHtml += '</div></div>';

    var rightHtml = '<div class="detail-col">' + renderOrderDetail(selectedOrder) + '</div>';

    var mainEl = document.getElementById('main-content');
    mainEl.innerHTML = '<div class="workspace-grid">' + leftHtml + rightHtml + '</div>';

    // Event bindings pro výběr zakázky
    var items = mainEl.querySelectorAll('.order-item');
    for (var k = 0; k < items.length; k++) {
      items[k].addEventListener('click', function () {
        state.selectedOrderId = this.getAttribute('data-order-id');
        render();
      });
    }

    var toggleBtn = document.getElementById('btn-toggle-readonly');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', function () {
        state.showReadonlyOrders = !state.showReadonlyOrders;
        render();
      });
    }

    var subTabBtns = mainEl.querySelectorAll('.detail-tab-btn');
    for (var st = 0; st < subTabBtns.length; st++) {
      subTabBtns[st].addEventListener('click', function () {
        state.detailSubTab = this.getAttribute('data-subtab');
        render();
      });
    }

    if (selectedOrder) {
      bindActionPanelEvents(selectedOrder);
    }
  }

  function renderWarehouseAndCatalogView() {
    var canRestock = state.activeRole === ROLES.SKLADNIK;
    var canCreateCard = state.activeRole === ROLES.SKLADNIK || state.activeRole === ROLES.PRIJIMACI_TECHNIK;
    var canBilling = WF.canEditBilling(state.activeRole);

    var stockRows = '';
    for (var i = 0; i < state.db.servisni_material.length; i++) {
      var m = state.db.servisni_material[i];
      var free = Data.getFreeStock(m);
      var dod = Data.findById(state.db.dodavatele, 'id_dodavatele', m.id_dodavatele);
      var stockBadge =
        free > 5
          ? '<span class="badge badge-uzavrena">Volné: ' + free + ' ks</span>'
          : free > 0
          ? '<span class="badge badge-aktivni">Volné: ' + free + ' ks</span>'
          : '<span class="badge badge-zrusena">Není skladem (0 ks)</span>';

      stockRows +=
        '<tr>' +
        '<td class="mono"><strong>' +
        esc(m.kod_dilu) +
        '</strong></td>' +
        '<td>' +
        esc(m.nazev) +
        '<div class="meta-sub">' +
        esc(dod ? dod.nazev : m.id_dodavatele) +
        '</div></td>' +
        '<td><strong>' +
        m.mnozstvi_skladem +
        ' ks</strong></td>' +
        '<td>' +
        m.mnozstvi_rezervovane +
        ' ks</td>' +
        '<td>' +
        stockBadge +
        '</td>' +
        '<td class="text-right">' +
        Data.formatCZK(m.jednotkova_cena) +
        '</td>' +
        '<td class="text-right">' +
        (canRestock
          ? '<button type="button" class="btn btn-secondary btn-sm btn-quick-restock" data-mat-id="' +
            esc(m.id_materialu) +
            '">+ Naskladnit</button>'
          : '<span class="meta-sub">Jen Skladník</span>') +
        '</td></tr>';
    }

    var catalogRows = '';
    for (var j = 0; j < state.db.cenik_ukonu.length; j++) {
      var c = state.db.cenik_ukonu[j];
      catalogRows +=
        '<tr>' +
        '<td class="mono">' +
        esc(c.kod) +
        '</td>' +
        '<td><strong>' +
        esc(c.nazev_ukonu) +
        '</strong><div class="meta-sub">' +
        esc(c.popis) +
        '</div></td>' +
        '<td>' +
        c.vychozi_hodiny +
        ' h</td>' +
        '<td class="text-right">' +
        Data.formatCZK(c.hodinova_sazba) +
        '/h</td>' +
        '<td class="text-right"><strong>' +
        Data.formatCZK(c.vychozi_hodiny * c.hodinova_sazba) +
        '</strong></td></tr>';
    }

    var supRows = '';
    for (var s = 0; s < state.db.objednavky_dodavateli.length; s++) {
      var o = state.db.objednavky_dodavateli[s];
      var om = Data.findById(state.db.servisni_material, 'id_materialu', o.id_materialu);
      var od = Data.findById(state.db.dodavatele, 'id_dodavatele', o.id_dodavatele);
      var oz = Data.findById(state.db.zakazky, 'id_zakazky', o.id_zakazky);
      supRows +=
        '<tr>' +
        '<td class="mono">' +
        esc(o.id_objednavky) +
        '</td>' +
        '<td>' +
        esc(oz ? oz.cislo_zakazky : o.id_zakazky) +
        '</td>' +
        '<td>' +
        esc(om ? om.kod_dilu + ' – ' + om.nazev : o.id_materialu) +
        '</td>' +
        '<td>' +
        esc(od ? od.nazev : o.id_dodavatele) +
        '</td>' +
        '<td>' +
        o.mnozstvi +
        ' ks</td>' +
        '<td>' +
        esc(Data.formatDateTime(o.datum_objednani)) +
        '</td>' +
        '<td><span class="badge ' +
        (o.stav === 'Dodáno' ? 'badge-uzavrena' : 'badge-aktivni') +
        '">' +
        esc(o.stav) +
        '</span></td></tr>';
    }

    var custRows = '';
    for (var ci = 0; ci < state.db.zakaznici.length; ci++) {
      var cz = state.db.zakaznici[ci];
      custRows +=
        '<tr>' +
        '<td><strong>' +
        esc(cz.jmeno + ' ' + cz.prijmeni) +
        '</strong><div class="meta-sub">' +
        esc(cz.telefon + ' · ' + cz.email) +
        '</div></td>' +
        '<td>' +
        esc(cz.adresa) +
        '</td>' +
        '<td>' +
        esc(cz.fakturacni_udaje) +
        '</td>' +
        '<td class="text-right">' +
        (canBilling
          ? '<button type="button" class="btn btn-secondary btn-sm btn-edit-billing" data-cust-id="' +
            esc(cz.id_zakaznika) +
            '">Upravit fakturační údaje</button>'
          : '<span class="badge badge-neutral" title="AK05: Mechanik ani Skladník nesmí měnit fakturační údaje">AK05: Uzamčeno</span>') +
        '</td></tr>';
    }

    var mainEl = document.getElementById('main-content');
    mainEl.innerHTML =
      '<div class="two-col-module">' +
      '<div class="card">' +
      '<div class="card-header"><h2 class="card-title">Sklad servisního materiálu (WMS)</h2>' +
      (canCreateCard ? '<button type="button" class="btn btn-primary btn-sm" id="btn-add-mat-card">+ Nová skladová karta</button>' : '') +
      '</div>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Kód</th><th>Název a dodavatel</th><th>Fyzicky</th><th>Rezerv.</th><th>Volné</th><th class="text-right">Cena bez DPH</th><th class="text-right">Správa</th></tr></thead><tbody>' +
      stockRows +
      '</tbody></table></div></div>' +
      '<div style="display:flex; flex-direction:column; gap:18px;">' +
      '<div class="card">' +
      '<div class="card-header"><h2 class="card-title">Ceník servisních úkonů (bez DPH)</h2></div>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Kód</th><th>Úkon</th><th>Norma</th><th class="text-right">Sazba</th><th class="text-right">Cena</th></tr></thead><tbody>' +
      catalogRows +
      '</tbody></table></div></div>' +
      '<div class="card">' +
      '<div class="card-header"><h2 class="card-title">Objednávky materiálu u dodavatelů</h2></div>' +
      (supRows
        ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>ID</th><th>Zakázka</th><th>Materiál</th><th>Dodavatel</th><th>Ks</th><th>Datum</th><th>Stav</th></tr></thead><tbody>' +
          supRows +
          '</tbody></table></div>'
        : '<div class="empty-state"><span>Zatím nevznikla žádná objednávka u dodavatele.</span></div>') +
      '</div>' +
      '</div></div>' +
      '<div class="card" style="margin-top:18px;">' +
      '<div class="card-header"><h2 class="card-title">Evidence zákazníků a fakturačních údajů (kontrola oprávnění AK05)</h2>' +
      (!canBilling ? '<span class="badge badge-zrusena">Role „' + esc(state.activeRole) + '“ nemá právo měnit fakturační údaje</span>' : '<span class="badge badge-uzavrena">Přijímací technik může upravovat fakturační údaje</span>') +
      '</div>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Zákazník</th><th>Adresa</th><th>Fakturační údaje (IČO/DIČ)</th><th class="text-right">Akce</th></tr></thead><tbody>' +
      custRows +
      '</tbody></table></div></div>';

    var restockBtns = mainEl.querySelectorAll('.btn-quick-restock');
    for (var rbi = 0; rbi < restockBtns.length; rbi++) {
      restockBtns[rbi].addEventListener('click', function () {
        var idMat = this.getAttribute('data-mat-id');
        var mat = Data.findById(state.db.servisni_material, 'id_materialu', idMat);
        var val = global.prompt('Kolik kusů dílu ' + (mat ? mat.kod_dilu : '') + ' naskladnit?', '5');
        if (val === null) return;
        try {
          WF.restockDirectMaterial(state.db, state.activeRole, idMat, Number(val));
          showToast('Naskladněno +' + val + ' ks.', 'success');
          render();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    var addCardBtn = document.getElementById('btn-add-mat-card');
    if (addCardBtn) {
      addCardBtn.addEventListener('click', openNewMaterialCardModal);
    }

    var editBilBtns = mainEl.querySelectorAll('.btn-edit-billing');
    for (var eb = 0; eb < editBilBtns.length; eb++) {
      editBilBtns[eb].addEventListener('click', function () {
        var cid = this.getAttribute('data-cust-id');
        var cz = Data.findById(state.db.zakaznici, 'id_zakaznika', cid);
        if (!cz) return;
        var val = global.prompt('Fakturační údaje (IČO/DIČ) pro ' + cz.jmeno + ' ' + cz.prijmeni + ':', cz.fakturacni_udaje || '');
        if (val === null) return;
        try {
          WF.updateCustomerBilling(state.db, state.activeRole, cid, val);
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
        showToast('Fakturační údaje aktualizovány.', 'success');
        render();
      });
    }
  }

  function renderLogISView() {
    var orderOpts = '<option value="ALL"' + (state.logOrderFilter === 'ALL' ? ' selected' : '') + '>Všechny zakázky</option>';
    for (var i = 0; i < state.db.zakazky.length; i++) {
      var z = state.db.zakazky[i];
      orderOpts +=
        '<option value="' +
        esc(z.id_zakazky) +
        '"' +
        (state.logOrderFilter === z.id_zakazky ? ' selected' : '') +
        '>' +
        esc(z.cislo_zakazky) +
        '</option>';
    }

    var rolesList = [ROLES.PRIJIMACI_TECHNIK, ROLES.MECHANIK, ROLES.SKLADNIK, ROLES.ZAKAZNIK, ROLES.IS_SYSTEM];
    var roleOpts = '<option value="ALL"' + (state.logRoleFilter === 'ALL' ? ' selected' : '') + '>Všechny role</option>';
    for (var r = 0; r < rolesList.length; r++) {
      roleOpts +=
        '<option value="' +
        esc(rolesList[r]) +
        '"' +
        (state.logRoleFilter === rolesList[r] ? ' selected' : '') +
        '>' +
        esc(rolesList[r]) +
        '</option>';
    }

    var rowsHtml = '';
    var count = 0;
    for (var l = state.db.audit_log.length - 1; l >= 0; l--) {
      var lg = state.db.audit_log[l];
      if (state.logOrderFilter !== 'ALL' && lg.id_zakazky !== state.logOrderFilter) continue;
      if (state.logRoleFilter !== 'ALL' && lg.role !== state.logRoleFilter) continue;
      count++;
      rowsHtml +=
        '<tr>' +
        '<td class="mono">' +
        esc(Data.formatDateTime(lg.datum_cas)) +
        '</td>' +
        '<td><strong>' +
        esc(lg.cislo_zakazky || 'SYSTÉM') +
        '</strong></td>' +
        '<td><span class="role-pill role-' +
        roleClass(lg.role) +
        '">' +
        esc(lg.role) +
        '</span><div class="meta-sub">' +
        esc(lg.uzivatel) +
        '</div></td>' +
        '<td>' +
        stepTypeBadge(lg.typ_kroku) +
        '<div class="meta-sub mono">' +
        esc(lg.bpmn_id) +
        '</div></td>' +
        '<td><strong>' +
        esc(lg.akce) +
        '</strong><div class="meta-sub">' +
        esc(lg.detail) +
        '</div></td>' +
        '<td class="mono">' +
        (lg.novy_krok ? esc((lg.predchozi_krok || 'START') + ' → ' + lg.novy_krok) : '—') +
        '</td></tr>';
    }

    var mainEl = document.getElementById('main-content');
    mainEl.innerHTML =
      '<div class="card">' +
      '<div class="card-header">' +
      '<h2 class="card-title">Auditní log IS autoservisu (' +
      count +
      ' záznamů)</h2>' +
      '<div style="display:flex; flex-wrap:wrap; gap:8px;">' +
      '<select class="select" id="log-order-filter" style="width:auto;">' +
      orderOpts +
      '</select>' +
      '<select class="select" id="log-role-filter" style="width:auto;">' +
      roleOpts +
      '</select>' +
      '</div>' +
      '</div>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Časové razítko</th><th>Zakázka</th><th>Role / Uživatel</th><th>Typ BPMN</th><th>Akce a detail</th><th>Přechod stavu</th></tr></thead><tbody>' +
      (rowsHtml || '<tr><td colspan="6" class="empty-state">Žádné záznamy neodpovídají filtru.</td></tr>') +
      '</tbody></table></div></div>';

    document.getElementById('log-order-filter').addEventListener('change', function () {
      state.logOrderFilter = this.value;
      render();
    });
    document.getElementById('log-role-filter').addEventListener('change', function () {
      state.logRoleFilter = this.value;
      render();
    });
  }

  // =========================================================================
  // MODÁLY (Nový požadavek, Přímý příjem, Faktura, Nová skladová karta)
  // =========================================================================

  function openModal(title, bodyHtml, footerHtml) {
    var root = document.getElementById('modal-root');
    root.innerHTML =
      '<div class="modal-card" role="dialog" aria-modal="true">' +
      '<div class="modal-header"><h2>' +
      esc(title) +
      '</h2><button type="button" class="btn btn-secondary btn-sm no-print" id="modal-close-x">✕</button></div>' +
      '<div class="modal-body">' +
      bodyHtml +
      '</div>' +
      (footerHtml ? '<div class="modal-footer no-print">' + footerHtml + '</div>' : '') +
      '</div>';
    root.classList.remove('hidden');
    root.setAttribute('aria-hidden', 'false');

    document.getElementById('modal-close-x').addEventListener('click', closeModal);
  }

  function closeModal() {
    var root = document.getElementById('modal-root');
    root.classList.add('hidden');
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML = '';
  }

  function buildCustomerAndVehicleSelectorHtml(prefix) {
    var custOpts = '';
    for (var i = 0; i < state.db.zakaznici.length; i++) {
      var c = state.db.zakaznici[i];
      custOpts += '<option value="' + esc(c.id_zakaznika) + '">' + esc(c.jmeno + ' ' + c.prijmeni + ' (' + c.telefon + ')') + '</option>';
    }
    custOpts += '<option value="__NEW__">+ Nový zákazník...</option>';

    return (
      '<div class="form-grid">' +
      '<div class="form-group"><label>Zákazník</label><select class="select" id="' +
      prefix +
      '-cust-select">' +
      custOpts +
      '</select></div>' +
      '<div class="form-group"><label>Vozidlo</label><select class="select" id="' +
      prefix +
      '-veh-select"></select></div>' +
      '</div>' +
      '<div id="' +
      prefix +
      '-new-cust-fields" class="hidden line-items-box">' +
      '<div style="font-weight:700; margin-bottom:8px;">Údaje nového zákazníka</div>' +
      '<div class="form-grid">' +
      '<div class="form-group"><label>Jméno *</label><input type="text" class="input" id="' +
      prefix +
      '-nc-jmeno"></div>' +
      '<div class="form-group"><label>Příjmení *</label><input type="text" class="input" id="' +
      prefix +
      '-nc-prijmeni"></div>' +
      '<div class="form-group"><label>Telefon *</label><input type="text" class="input" id="' +
      prefix +
      '-nc-tel" placeholder="+420 ..."></div>' +
      '<div class="form-group"><label>E-mail</label><input type="email" class="input" id="' +
      prefix +
      '-nc-email"></div>' +
      '<div class="form-group"><label>Adresa</label><input type="text" class="input" id="' +
      prefix +
      '-nc-adresa"></div>' +
      '<div class="form-group"><label>Fakturační údaje (IČO/DIČ)</label><input type="text" class="input" id="' +
      prefix +
      '-nc-fakt"></div>' +
      '</div></div>' +
      '<div id="' +
      prefix +
      '-new-veh-fields" class="hidden line-items-box">' +
      '<div style="font-weight:700; margin-bottom:8px;">Údaje nového vozidla</div>' +
      '<div class="form-grid">' +
      '<div class="form-group"><label>SPZ *</label><input type="text" class="input" id="' +
      prefix +
      '-nv-spz" placeholder="1AB 2345"></div>' +
      '<div class="form-group"><label>VIN</label><input type="text" class="input" id="' +
      prefix +
      '-nv-vin"></div>' +
      '<div class="form-group"><label>Značka *</label><input type="text" class="input" id="' +
      prefix +
      '-nv-znacka" placeholder="Škoda"></div>' +
      '<div class="form-group"><label>Model *</label><input type="text" class="input" id="' +
      prefix +
      '-nv-model" placeholder="Octavia"></div>' +
      '<div class="form-group"><label>Rok výroby</label><input type="number" class="input" id="' +
      prefix +
      '-nv-rok" value="2020"></div>' +
      '<div class="form-group"><label>Tachometr (km)</label><input type="number" class="input" id="' +
      prefix +
      '-nv-odo" value="85000"></div>' +
      '</div></div>'
    );
  }

  function bindCustomerVehicleSelector(prefix) {
    var custSel = document.getElementById(prefix + '-cust-select');
    var vehSel = document.getElementById(prefix + '-veh-select');
    var newCustBox = document.getElementById(prefix + '-new-cust-fields');
    var newVehBox = document.getElementById(prefix + '-new-veh-fields');

    function refreshVehicles() {
      var cid = custSel.value;
      if (cid === '__NEW__') {
        newCustBox.classList.remove('hidden');
        vehSel.innerHTML = '<option value="__NEW__">+ Nové vozidlo...</option>';
        newVehBox.classList.remove('hidden');
        return;
      }
      newCustBox.classList.add('hidden');
      var opts = '';
      for (var i = 0; i < state.db.vozidla.length; i++) {
        var v = state.db.vozidla[i];
        if (v.id_zakaznika === cid) {
          opts += '<option value="' + esc(v.id_vozidla) + '">' + esc(v.znacka + ' ' + v.model + ' (' + v.spz + ')') + '</option>';
        }
      }
      opts += '<option value="__NEW__">+ Nové vozidlo...</option>';
      vehSel.innerHTML = opts;
      if (vehSel.value === '__NEW__') {
        newVehBox.classList.remove('hidden');
      } else {
        newVehBox.classList.add('hidden');
      }
    }

    custSel.addEventListener('change', refreshVehicles);
    vehSel.addEventListener('change', function () {
      if (this.value === '__NEW__') newVehBox.classList.remove('hidden');
      else newVehBox.classList.add('hidden');
    });

    refreshVehicles();
  }

  function extractCustomerVehiclePayload(prefix) {
    var cid = document.getElementById(prefix + '-cust-select').value;
    var vid = document.getElementById(prefix + '-veh-select').value;
    var payload = {
      id_zakaznika: cid === '__NEW__' ? null : cid,
      id_vozidla: vid === '__NEW__' ? null : vid
    };
    if (cid === '__NEW__') {
      payload.newCustomer = {
        jmeno: document.getElementById(prefix + '-nc-jmeno').value,
        prijmeni: document.getElementById(prefix + '-nc-prijmeni').value,
        telefon: document.getElementById(prefix + '-nc-tel').value,
        email: document.getElementById(prefix + '-nc-email').value,
        adresa: document.getElementById(prefix + '-nc-adresa').value,
        fakturacni_udaje: document.getElementById(prefix + '-nc-fakt').value
      };
    }
    if (vid === '__NEW__' || cid === '__NEW__') {
      payload.newVehicle = {
        spz: document.getElementById(prefix + '-nv-spz').value,
        vin: document.getElementById(prefix + '-nv-vin').value,
        znacka: document.getElementById(prefix + '-nv-znacka').value,
        model: document.getElementById(prefix + '-nv-model').value,
        rok_vyroby: document.getElementById(prefix + '-nv-rok').value,
        stav_tachometru: document.getElementById(prefix + '-nv-odo').value
      };
    }
    return payload;
  }

  function openCustomerRequestModal() {
    var body =
      '<p class="action-help">Odešlete požadavek na servis (BPMN krok <em>Předat požadavek na servis</em>). Přijímací technik následně převezme klíče, vozidlo a založí zakázku v IS.</p>' +
      buildCustomerAndVehicleSelectorHtml('creq') +
      '<div class="form-group"><label>Popis požadovaného servisu / závady *</label>' +
      '<textarea class="textarea" id="creq-desc" placeholder="Popište závadu nebo požadovanou údržbu..."></textarea></div>';

    var footer =
      '<button type="button" class="btn btn-secondary" id="creq-cancel">Zrušit</button>' +
      '<button type="button" class="btn btn-primary" id="creq-submit">Odeslat požadavek na servis</button>';

    openModal('Nový požadavek na servis (Zákazník)', body, footer);
    bindCustomerVehicleSelector('creq');
    on('creq-cancel', 'click', closeModal);
    on('creq-submit', 'click', function () {
      var created;
      try {
        var payload = extractCustomerVehiclePayload('creq');
        payload.popis_pozadavku = document.getElementById('creq-desc').value;
        created = WF.customerSubmitRequest(state.db, state.activeRole, payload);
      } catch (err) {
        showToast(err.message, 'error');
        return;
      }
      if (state.customerFilterId !== 'ALL' && state.customerFilterId !== created.id_zakaznika) {
        state.customerFilterId = created.id_zakaznika;
      }
      state.selectedOrderId = created.id_zakazky;
      closeModal();
      showToast('Požadavek ' + created.cislo_zakazky + ' odeslán do servisu.', 'success');
      render();
    });
  }

  function openIntakeModal() {
    var body =
      '<p class="action-help">Přímý příjem vozidla a založení servisní zakázky přijímacím technikem.</p>' +
      buildCustomerAndVehicleSelectorHtml('mintake') +
      '<div class="form-group"><label>Popis požadavku / závady *</label>' +
      '<textarea class="textarea" id="mintake-desc" placeholder="Např. Výměna oleje, diagnostika dobíjení..."></textarea></div>' +
      '<div class="form-grid" style="margin-bottom:12px;">' +
      '<label class="check-row"><input type="checkbox" id="mintake-keys" checked> Klíče od vozidla převzaty</label>' +
      '<label class="check-row"><input type="checkbox" id="mintake-veh" checked> Vozidlo převzato na příjem</label>' +
      '</div>' +
      '<div class="form-group"><label>Brána BPMN: Lze stanovit cenu rovnou?</label>' +
      '<div class="radio-cards">' +
      '<label class="radio-card"><input type="radio" name="mintake-price" value="false" checked> <div><strong>Ne – předat na vstupní diagnostiku</strong><div class="meta-sub">Mechanik určí závadu a potřebné díly.</div></div></label>' +
      '<label class="radio-card"><input type="radio" name="mintake-price" value="true"> <div><strong>Ano – stanovit cenu ihned</strong><div class="meta-sub">IS rovnou vytvoří cenovou nabídku.</div></div></label>' +
      '</div></div>' +
      '<div id="mintake-direct-box" class="hidden">' +
      '<div class="form-group"><label>Plánované úkony (pro nabídku)</label>' +
      renderPriceChipsHtml() +
      '<div class="line-items-box" id="mintake-labor-rows"></div>' +
      '<button type="button" class="btn btn-secondary btn-sm" id="btn-mintake-add-labor">+ Přidat úkon</button></div>' +
      '<div class="form-group"><label>Plánovaný materiál ze skladu</label>' +
      '<div class="line-items-box" id="mintake-mat-rows"></div>' +
      '<button type="button" class="btn btn-secondary btn-sm" id="btn-mintake-add-mat">+ Přidat díl</button></div>' +
      '</div>';

    var footer =
      '<button type="button" class="btn btn-secondary" id="mintake-cancel">Zrušit</button>' +
      '<button type="button" class="btn btn-primary" id="mintake-submit">Založit zakázku v IS</button>';

    openModal('Nová zakázka – přímý příjem vozidla', body, footer);
    bindCustomerVehicleSelector('mintake');

    var mLaborBox = document.getElementById('mintake-labor-rows');
    var mMatBox = document.getElementById('mintake-mat-rows');
    var mDirectBox = document.getElementById('mintake-direct-box');

    bindPriceChips(document.getElementById('modal-root'), mLaborBox);
    document.getElementById('btn-mintake-add-labor').addEventListener('click', function () {
      appendLaborRow(mLaborBox);
    });
    document.getElementById('btn-mintake-add-mat').addEventListener('click', function () {
      appendMaterialRow(mMatBox);
    });

    var mRadios = document.querySelectorAll('input[name="mintake-price"]');
    for (var i = 0; i < mRadios.length; i++) {
      mRadios[i].addEventListener('change', function () {
        if (this.value === 'true') {
          mDirectBox.classList.remove('hidden');
          if (mLaborBox.children.length === 0) appendLaborRow(mLaborBox);
        } else {
          mDirectBox.classList.add('hidden');
        }
      });
    }

    on('mintake-cancel', 'click', closeModal);
    on('mintake-submit', 'click', function () {
      var created;
      try {
        var payload = extractCustomerVehiclePayload('mintake');
        var checkedPrice = document.querySelector('input[name="mintake-price"]:checked');
        var yes = checkedPrice ? checkedPrice.value === 'true' : false;
        payload.popis_pozadavku = document.getElementById('mintake-desc').value;
        payload.klice_prevzaty = document.getElementById('mintake-keys').checked;
        payload.vozidlo_prevzato = document.getElementById('mintake-veh').checked;
        payload.lze_stanovit_cenu = yes;
        payload.odhad_prace = yes ? readLaborRows(mLaborBox) : [];
        payload.materialy = yes ? readMaterialRows(mMatBox) : [];

        created = WF.technicianIntakeOrder(state.db, state.activeRole, payload);
      } catch (err) {
        showToast(err.message, 'error');
        return;
      }
      state.selectedOrderId = created.id_zakazky;
      closeModal();
      showToast('Zakázka ' + created.cislo_zakazky + ' byla založena v IS.', 'success');
      render();
    });
  }

  function openInvoiceModal(idZakazky, allowPayActions) {
    var zakazka = Data.findById(state.db.zakazky, 'id_zakazky', idZakazky);
    var platba = WF.getOrderPayment(state.db, idZakazky);
    if (!zakazka || !platba) return;
    var cust = Data.findById(state.db.zakaznici, 'id_zakaznika', zakazka.id_zakaznika);
    var veh = Data.findById(state.db.vozidla, 'id_vozidla', zakazka.id_vozidla);

    var ukony = [];
    for (var i = 0; i < state.db.servisni_ukony.length; i++) {
      if (state.db.servisni_ukony[i].id_zakazky === idZakazky) ukony.push(state.db.servisni_ukony[i]);
    }
    var odepsane = WF.getOrderMaterials(state.db, idZakazky, 'Odepsáno');

    var linesHtml = '';
    for (var u = 0; u < ukony.length; u++) {
      var uk = ukony[u];
      linesHtml +=
        '<tr><td>Práce: ' +
        esc(uk.nazev_ukonu) +
        '</td><td>' +
        uk.odpracovane_hodiny +
        ' hod</td><td class="text-right">' +
        Data.formatCZK(uk.hodinova_sazba) +
        '</td><td class="text-right">' +
        Data.formatCZK(uk.cena_celkem) +
        '</td></tr>';
    }
    for (var m = 0; m < odepsane.length; m++) {
      var pol = odepsane[m];
      var mat = Data.findById(state.db.servisni_material, 'id_materialu', pol.id_materialu);
      linesHtml +=
        '<tr><td>Díl: ' +
        esc(mat ? mat.kod_dilu + ' – ' + mat.nazev : pol.id_materialu) +
        '</td><td>' +
        pol.pozadovane_mnozstvi +
        ' ks</td><td class="text-right">' +
        Data.formatCZK(pol.jednotkova_cena) +
        '</td><td class="text-right">' +
        Data.formatCZK(pol.jednotkova_cena * pol.pozadovane_mnozstvi) +
        '</td></tr>';
    }

    var body =
      '<div class="invoice-box">' +
      '<div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px;">' +
      '<div><h3 style="margin:0;">FAKTURA – DAŇOVÝ DOKLAD č. ' +
      esc(platba.cislo_faktury) +
      '</h3><div class="meta-sub">Zakázka: ' +
      esc(zakazka.cislo_zakazky) +
      ' · Vystaveno: ' +
      esc(Data.formatDate(zakazka.datum_uzavreni)) +
      '</div></div>' +
      '<div>' +
      (platba.stav_platby === 'Zaplaceno'
        ? '<span class="badge badge-uzavrena">ZAPLACENO (' + esc(Data.formatDateTime(platba.datum_uhrady)) + ')</span>'
        : '<span class="badge badge-aktivni">ČEKÁ NA ÚHRADU</span>') +
      '</div></div>' +
      '<div class="invoice-parties">' +
      '<div><div class="meta-label">Dodavatel</div><strong>Autoservis Oprava & Údržba s.r.o.</strong><div class="meta-sub">Průmyslová 148, Praha 10<br>IČO: 28411022, DIČ: CZ28411022<br>Č. účtu: 123456789/0800 · VS: ' +
      esc(platba.cislo_faktury.replace(/\D/g, '')) +
      '</div></div>' +
      '<div><div class="meta-label">Odběratel</div><strong>' +
      esc(cust ? cust.jmeno + ' ' + cust.prijmeni : '') +
      '</strong><div class="meta-sub">' +
      esc(cust ? cust.adresa : '') +
      '<br>' +
      esc(cust ? cust.fakturacni_udaje : '') +
      '<br>Vozidlo: ' +
      esc(veh ? veh.znacka + ' ' + veh.model + ' (' + veh.spz + ')' : '') +
      '</div></div></div>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Položka</th><th>Množství</th><th class="text-right">Cena/j. bez DPH</th><th class="text-right">Celkem bez DPH</th></tr></thead><tbody>' +
      linesHtml +
      '</tbody></table></div>' +
      renderPriceBreakdownBox('Rekapitulace DPH a částky k úhradě', zakazka.konecna_cena_rozpis) +
      '</div>';

    var footer = '<button type="button" class="btn btn-secondary" id="inv-print">Tisknout</button>';
    if (allowPayActions && state.activeRole === ROLES.ZAKAZNIK && zakazka.workflow_krok === 'CEKA_NA_VOLBU_PLATBY') {
      footer +=
        '<button type="button" class="btn btn-danger" id="inv-pay-fail">Simulovat nezdařenou platbu</button>' +
        '<button type="button" class="btn btn-success" id="inv-pay-ok">Zaplatit na fakturu (uhradit)</button>';
    }
    footer += '<button type="button" class="btn btn-secondary" id="inv-close">Zavřít</button>';

    openModal('Faktura ' + platba.cislo_faktury, body, footer);
    document.getElementById('inv-close').addEventListener('click', closeModal);
    document.getElementById('inv-print').addEventListener('click', function () {
      global.print();
    });

    var btnFail = document.getElementById('inv-pay-fail');
    if (btnFail) {
      btnFail.addEventListener('click', function () {
        var res;
        try {
          res = WF.customerProcessPayment(state.db, state.activeRole, idZakazky, 'Faktura', true);
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
        closeModal();
        showToast(res.message, 'error');
        render();
      });
    }

    var btnOk = document.getElementById('inv-pay-ok');
    if (btnOk) {
      btnOk.addEventListener('click', function () {
        try {
          WF.customerProcessPayment(state.db, state.activeRole, idZakazky, 'Faktura', false);
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
        closeModal();
        showToast('Faktura ' + platba.cislo_faktury + ' uhrazena. Vozidlo uvolněno k výdeji.', 'success');
        render();
      });
    }
  }

  function openNewMaterialCardModal() {
    var dodOpts = '';
    for (var i = 0; i < state.db.dodavatele.length; i++) {
      var d = state.db.dodavatele[i];
      dodOpts += '<option value="' + esc(d.id_dodavatele) + '">' + esc(d.nazev) + '</option>';
    }
    var body =
      '<div class="form-grid">' +
      '<div class="form-group"><label>Kód dílu *</label><input type="text" class="input" id="nmat-code" placeholder="NAP-001"></div>' +
      '<div class="form-group"><label>Název dílu *</label><input type="text" class="input" id="nmat-name" placeholder="Napínák řemene"></div>' +
      '<div class="form-group"><label>Počáteční množství skladem (ks)</label><input type="number" class="input" id="nmat-qty" min="0" value="0"></div>' +
      '<div class="form-group"><label>Jednotková cena bez DPH (Kč)</label><input type="number" class="input" id="nmat-price" min="0" value="890"></div>' +
      '<div class="form-group"><label>Primární dodavatel</label><select class="select" id="nmat-dod">' +
      dodOpts +
      '</select></div>' +
      '</div>';

    var footer =
      '<button type="button" class="btn btn-secondary" id="nmat-cancel">Zrušit</button>' +
      '<button type="button" class="btn btn-primary" id="nmat-save">Uložit skladovou kartu</button>';

    openModal('Nová skladová karta materiálu', body, footer);
    on('nmat-cancel', 'click', closeModal);
    on('nmat-save', 'click', function () {
      try {
        WF.addCatalogMaterial(state.db, state.activeRole, {
          kod_dilu: document.getElementById('nmat-code').value,
          nazev: document.getElementById('nmat-name').value,
          mnozstvi_skladem: document.getElementById('nmat-qty').value,
          jednotkova_cena: document.getElementById('nmat-price').value,
          id_dodavatele: document.getElementById('nmat-dod').value
        });
      } catch (err) {
        showToast(err.message, 'error');
        return;
      }
      closeModal();
      showToast('Skladová karta byla přidána.', 'success');
      render();
    });
  }

  // =========================================================================
  // HLAVNÍ RENDER & INICIALIZACE
  // =========================================================================

  function render() {
    renderTopNav();
    renderRoleBanner();
    if (state.activeView === 'Sklad & ceník') {
      renderWarehouseAndCatalogView();
    } else if (state.activeView === 'Log IS') {
      renderLogISView();
    } else {
      renderRoleWorkspace();
    }
  }

  function bindGlobalDbControls() {
    document.getElementById('btn-export-db').addEventListener('click', function () {
      Data.exportDB(state.db);
      showToast('Databáze exportována do souboru JSON.', 'success');
    });

    var fileInput = document.getElementById('input-import-db');
    document.getElementById('btn-import-db').addEventListener('click', function () {
      fileInput.value = '';
      fileInput.click();
    });

    fileInput.addEventListener('change', function () {
      var file = this.files && this.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function (ev) {
        try {
          state.db = Data.importDBFromJson(ev.target.result);
          state.selectedOrderId = null;
          ensureValidSelectedOrder();
          showToast('Databáze úspěšně naimportována.', 'success');
          render();
        } catch (err) {
          showToast('Chyba importu JSON: ' + err.message, 'error');
        }
      };
      reader.readAsText(file, 'utf-8');
    });

    document.getElementById('btn-reset-db').addEventListener('click', function () {
      if (!global.confirm('Opravdu chcete obnovit výchozí demo data? Veškeré aktuální změny v localStorage budou přepsány.')) {
        return;
      }
      state.db = Data.resetDB();
      state.selectedOrderId = null;
      ensureValidSelectedOrder();
      showToast('Demo data byla obnovena do výchozího stavu.', 'info');
      render();
    });
  }

  function init() {
    bindGlobalDbControls();
    selectFirstTaskForRole(state.activeRole);
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
