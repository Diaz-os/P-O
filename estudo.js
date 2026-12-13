// ==========================================================
// Asas do Brasil — Plano de estudo (gerador) e Fluxograma interativo
// Usa helpers de script.js: $, $$, ler, guardar, toast, abrirAba, abas
// ==========================================================
(function () {
  const PL = window.PLANOS;
  const FL = window.FLUXOS_SVG;
  const INFO = window.FLUXO_INFO;

  const pad = (n) => String(n).padStart(2, "0");
  const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseISO = (s) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || "");
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  };
  const addDias = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const curto = (d) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
  const longa = (d) => `${curto(d)}/${d.getFullYear()}`;
  const hoje = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const proxSegunda = () => { const d = hoje(); return addDias(d, (8 - d.getDay()) % 7 || 7); };
  const arred = (x) => Math.round(x * 2) / 2;
  const fh = (x) => String(x).replace(".", ",") + " h";
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

  // ======================================================
  //  PLANO DE ESTUDO
  // ======================================================
  const LS = "asas.estudo.cfg";
  let cfg = ler(LS, { plano: "pp", por: {} });
  if (!PL[cfg.plano]) cfg.plano = "pp";

  const alvosEl = $("#est-alvos");
  const selHoras = $("#est-horas");
  const selSem = $("#est-semanas");
  const inpIni = $("#est-inicio");
  const inpProva = $("#est-prova");

  const NOMES_CURTOS = { pp: ["PP", "Piloto Privado"], pc: ["PC", "Piloto Comercial"], anac: ["ANAC", "Concurso ANAC"], nav: ["NAV Brasil", "Operador de Torre"] };

  alvosEl.innerHTML = Object.keys(PL)
    .map((k) => `<button type="button" class="alvo" role="tab" data-pl="${k}"><b>${NOMES_CURTOS[k][0]}</b><span>${NOMES_CURTOS[k][1]}</span><small>${PL[k].banca}</small></button>`)
    .join("");

  function cfgAtual() {
    const k = cfg.plano;
    if (!cfg.por[k]) cfg.por[k] = { horas: PL[k].horas, semanas: PL[k].semanas, inicio: isoDate(proxSegunda()), prova: "" };
    return cfg.por[k];
  }

  function aplicarControles() {
    const c = cfgAtual();
    const opt = (sel, v) => {
      if (![...sel.options].some((o) => +o.value === +v)) {
        const o = document.createElement("option"); o.value = v; o.textContent = v + (sel === selHoras ? " h" : "");
        sel.appendChild(o);
      }
      sel.value = String(v);
    };
    opt(selHoras, c.horas);
    opt(selSem, c.semanas);
    inpIni.value = c.inicio;
    inpProva.value = c.prova || "";
    $$(".alvo", alvosEl).forEach((b) => {
      const ativo = b.dataset.pl === cfg.plano;
      b.classList.toggle("ativo", ativo);
      b.setAttribute("aria-selected", ativo);
    });
  }

  // ---- geração ------------------------------------------------
  function ajustarContagens(n, mats, T) {
    let tot = n.reduce((a, b) => a + b, 0);
    let guard = 0;
    while (tot !== T && guard++ < 500) {
      let best = -1;
      if (tot < T) {
        let bv = -1;
        mats.forEach((m, i) => { if (n[i] < m.t.length) { const v = m.p / n[i]; if (v > bv) { bv = v; best = i; } } });
        if (best < 0) break;
        n[best]++; tot++;
      } else {
        let bv = Infinity;
        mats.forEach((m, i) => { if (n[i] > 1) { const v = m.p / (n[i] - 1); if (v < bv) { bv = v; best = i; } } });
        if (best < 0) break;
        n[best]--; tot--;
      }
    }
    return n;
  }

  const SPL = { base: [0.55, 0.25, 0.2], apro: [0.25, 0.55, 0.2], final: [0.1, 0.5, 0.4] };
  function horasFase(H, fase) {
    const [a, b] = SPL[fase];
    const t = arred(H * a);
    const q = arred(H * b);
    const r = Math.max(0, arred(H - t - q));
    return { t, q, r };
  }

  function gerar(chave, H, Wpedido) {
    const pl = PL[chave];
    const mats = pl.materias;
    const k = H < 10 ? 1 : H < 20 ? 2 : 3;
    const soma = mats.reduce((s, m) => s + m.p, 0);

    let B = Math.max(2, Math.round(Wpedido * 0.4));
    let A = Math.max(1, Math.round(Wpedido * 0.35));
    const T = B * k;
    let n = mats.map((m) => Math.min(m.t.length, Math.max(1, Math.round((T * m.p) / soma))));
    n = ajustarContagens(n, mats, Math.min(T, mats.reduce((s, m) => s + m.t.length, 0)));
    const totChunks = n.reduce((a, b) => a + b, 0);
    B = Math.ceil(totChunks / k);
    if (B + A + 1 > Wpedido) A = Math.max(1, Wpedido - B - 1);
    const R = Math.max(1, Wpedido - B - A);
    const W = B + A + R;

    // blocos da fase base
    const chunks = [];
    mats.forEach((m, i) => {
      for (let j = 0; j < n[i]; j++) {
        const ini = Math.round((j * m.t.length) / n[i]);
        const fim = Math.round(((j + 1) * m.t.length) / n[i]);
        chunks.push({ m: m.n, tops: m.t.slice(ini, fim), parte: j + 1, de: n[i] });
      }
    });

    // rotação ponderada para a fase de aprofundamento
    const rot = [];
    const maxN = Math.max(...n);
    for (let r = 0; r < maxN; r++) mats.forEach((m, i) => { if (n[i] > r) rot.push(m.n); });

    const semanas = [];
    let ptr = 0;
    for (let w = 1; w <= W; w++) {
      if (w <= B) {
        const hs = horasFase(H, "base");
        const cs = chunks.slice((w - 1) * k, w * k);
        const Q = Math.round(hs.q * 8);
        const tarefas = cs.map((c) => `Estudar <strong>${esc(c.m)}</strong>${c.de > 1 ? ` (parte ${c.parte}/${c.de})` : ""}: ${esc(c.tops.join("; "))}.`);
        tarefas.push(`Resumo próprio (1 página) do que estudou e ${Q} questões dos temas da semana.`);
        tarefas.push("Revisões de 24 h e de 7 dias do que foi visto nas semanas anteriores.");
        const mini = w % 4 === 0;
        if (mini) tarefas.push("Mini-simulado (cerca de 30 questões) e atualização do erro-log.");
        semanas.push({ n: w, fase: "Base", cls: "base", tarefas, h: hs, meta: `${Q} questões e resumo de cada tema`, chk: mini ? "Mini-simulado" : "Fechar a semana no domingo" });
      } else if (w <= B + A) {
        const hs = horasFase(H, "apro");
        const Q = Math.round(hs.q * 8);
        const pegos = [];
        let guard = 0;
        while (pegos.length < Math.min(k, mats.length) && guard++ < 50) {
          const m = rot[ptr % rot.length]; ptr++;
          if (!pegos.includes(m)) pegos.push(m);
        }
        const tarefas = pegos.map((m) => `Aprofundar e resolver questões de <strong>${esc(m)}</strong>, priorizando os temas do erro-log.`);
        tarefas.push(`Meta de ${Q} questões na semana, com correção comentada.`);
        tarefas.push("Revisão espaçada (24 h, 7 e 30 dias).");
        const sim = (w - B) % 2 === 0;
        if (sim) tarefas.push("Simulado no estilo da banca (tempo real) e classificação dos erros.");
        semanas.push({ n: w, fase: "Aprofundamento", cls: "apro", tarefas, h: hs, meta: `${Q} questões${sim ? " e 1 simulado" : ""}`, chk: sim ? "Simulado na meta?" : "Erro-log atualizado" });
      } else {
        const hs = horasFase(H, "final");
        const ult = w === W;
        const idx = w - B - A;
        let tarefas, meta, chk;
        if (ult) {
          tarefas = ["Revisão leve dos resumos e do erro-log. Nada de matéria nova.", "Confirmar local, horário, documentos e como chegar.", "Dormir bem e descansar na véspera."];
          meta = "Prova";
          chk = "Pronto para a prova";
        } else if (idx % 2 === 1) {
          tarefas = ["Simulado completo, com o mesmo número de questões e o mesmo tempo da prova real.", "Correção detalhada e classificação de cada erro (conteúdo, atenção, interpretação, tempo)."];
          meta = "1 simulado completo";
          chk = "Nota do simulado";
        } else {
          tarefas = ["Revisão do erro-log e dos resumos das matérias de maior peso.", "Questões só dos temas fracos e segundo simulado parcial, se possível."];
          meta = "Fechar lacunas";
          chk = "Lacunas fechadas?";
        }
        semanas.push({ n: w, fase: "Reta final", cls: "final", tarefas, h: hs, meta, chk });
      }
    }

    // tarefas paralelas (CMA, escola, inscrição etc.)
    (pl.paralelo || []).forEach(([quando, texto]) => {
      let w;
      if (typeof quando === "number") w = quando;
      else if (quando === "R") w = W;
      else w = W - parseInt(quando.slice(2), 10);
      w = Math.min(W, Math.max(1, w));
      semanas[w - 1].tarefas.unshift(`<span class="par">Paralelo:</span> ${esc(texto)}`);
    });

    return { semanas, B, A, R, W, k };
  }

  // ---- estado de conclusão -------------------------------------
  let feitas = new Set();
  const chaveFeitas = () => `asas.estudo.done.${cfg.plano}`;
  function carregarFeitas() { feitas = new Set(ler(chaveFeitas(), [])); }

  let atual = null; // plano gerado
  let diasPorSemana = 5;

  function calcularSemanas() {
    const c = cfgAtual();
    const ini = parseISO(c.inicio) || proxSegunda();
    const prova = parseISO(c.prova);
    let W = +c.semanas;
    let aviso = "";
    selSem.disabled = false;
    if (prova) {
      const dias = Math.floor((prova - ini) / 86400000);
      if (dias < 28) {
        W = 4;
        aviso = "A prova está muito perto do início (menos de 4 semanas). O plano foi reduzido a 4 semanas; considere antecipar o início ou adiar a prova.";
      } else {
        W = Math.min(52, Math.floor(dias / 7));
        aviso = `Com a prova em ${longa(prova)}, seu plano tem ${W} semanas (a última termina antes da prova).`;
      }
      selSem.disabled = true;
    }
    $("#est-aviso-data").textContent = aviso;
    return { H: +c.horas, W, ini, prova };
  }

  function render() {
    const pl = PL[cfg.plano];
    const { H, W: Wp, ini, prova } = calcularSemanas();
    carregarFeitas();
    atual = gerar(cfg.plano, H, Wp);
    const { semanas, B, A, R, W, k } = atual;
    diasPorSemana = H <= 6 ? 3 : H <= 12 ? 5 : 6;
    const porDia = Math.round((H / diasPorSemana) * 10) / 10;

    const horasTotais = H * W;
    const questoes = semanas.reduce((s, x) => s + Math.round(x.h.q * 8), 0);
    const soma = pl.materias.reduce((s, m) => s + m.p, 0);

    $("#est-resumo").innerHTML = `
      <div class="est-cards">
        <div class="res-card dest"><span>Plano</span><strong>${pl.nome}</strong></div>
        <div class="res-card"><span>Duração</span><strong>${W} semanas</strong></div>
        <div class="res-card"><span>Carga</span><strong>${fh(H)} por semana</strong></div>
        <div class="res-card"><span>Rotina sugerida</span><strong>${diasPorSemana} dias × ${fh(porDia)}</strong></div>
        <div class="res-card"><span>Total de estudo</span><strong>${fh(horasTotais)}</strong></div>
        <div class="res-card"><span>Meta de questões</span><strong>≈ ${questoes.toLocaleString("pt-BR")}</strong></div>
      </div>
      <div class="fases">
        <span class="fase base" style="flex:${B}">Base · ${B} sem</span>
        <span class="fase apro" style="flex:${A}">Aprofundamento · ${A} sem</span>
        <span class="fase final" style="flex:${R}">Reta final · ${R} sem</span>
      </div>
      <h4 class="subtitulo-painel">Matérias e peso sugerido de estudo</h4>
      <div class="pesos">
        ${pl.materias.map((m) => `<div class="peso"><span>${m.n}</span><i style="width:${Math.round((m.p / soma) * 100)}%"></i><b>${Math.round((m.p / soma) * 100)}%</b></div>`).join("")}
      </div>
      <p class="legenda">${pl.banca}. Os pesos são sugestões para organizar o estudo, não os pesos oficiais da prova. ≈ 8 questões por hora, contando a correção.
      <button type="button" class="chip" data-d="${pl.detalhe}">Ver matérias e tópicos</button></p>
      ${prova ? `<p class="legenda">Prova: <strong>${longa(prova)}</strong></p>` : ""}`;

    desenharTabela(ini);
  }

  function desenharTabela(ini) {
    const { semanas } = atual;
    const h0 = hoje();
    const linhas = semanas
      .map((s) => {
        const di = addDias(ini, (s.n - 1) * 7);
        const df = addDias(di, 6);
        const agora = h0 >= di && h0 <= df;
        const feita = feitas.has(s.n);
        return `<tr class="${s.cls} ${feita ? "feita" : ""} ${agora ? "agora" : ""}" data-sem="${s.n}">
          <td class="c-ok"><input type="checkbox" data-sem="${s.n}" ${feita ? "checked" : ""} aria-label="Semana ${s.n} concluída"></td>
          <td class="c-sem"><b>${s.n}</b><small>${curto(di)} a ${curto(df)}</small>${agora ? '<em class="tag-agora">Esta semana</em>' : ""}</td>
          <td class="c-fase"><span class="pill ${s.cls}">${s.fase}</span></td>
          <td class="c-tar"><ul>${s.tarefas.map((t) => `<li>${t}</li>`).join("")}</ul></td>
          <td class="c-h"><b>${fh(s.h.t + s.h.q + s.h.r)}</b><small>Teoria ${fh(s.h.t)}<br>Questões ${fh(s.h.q)}<br>Revisão ${fh(s.h.r)}</small></td>
          <td class="c-meta"><b>${s.meta}</b><small>Checkpoint: ${s.chk}</small></td>
        </tr>`;
      })
      .join("");

    $("#est-semanas-tab").innerHTML = `<div class="tabela-rolagem"><table class="tabela est-tab">
      <thead><tr><th></th><th>Semana</th><th>Fase</th><th>O que fazer</th><th>Horas</th><th>Meta</th></tr></thead>
      <tbody>${linhas}</tbody></table></div>`;
    atualizarProgresso();
  }

  function atualizarProgresso() {
    const total = atual.W;
    const fe = [...feitas].filter((n) => n <= total).length;
    const pct = Math.round((fe / total) * 100);
    $("#est-progresso").innerHTML = `
      <div class="plano-topo"><div class="plano-barra"><span style="width:${pct}%"></span></div>
      <b>${pct}%</b><small>${fe} de ${total} semanas concluídas</small></div>`;
  }

  // ---- eventos ---------------------------------------------------
  alvosEl.addEventListener("click", (e) => {
    const b = e.target.closest("[data-pl]");
    if (!b) return;
    cfg.plano = b.dataset.pl;
    guardar(LS, cfg);
    aplicarControles();
    render();
  });

  function lerControles() {
    const c = cfgAtual();
    c.horas = +selHoras.value;
    c.semanas = +selSem.value;
    c.inicio = inpIni.value || isoDate(proxSegunda());
    c.prova = inpProva.value || "";
    guardar(LS, cfg);
    render();
  }
  [selHoras, selSem, inpIni, inpProva].forEach((el) => el.addEventListener("change", lerControles));

  $("#est-semanas-tab").addEventListener("change", (e) => {
    const c = e.target.closest("input[data-sem]");
    if (!c) return;
    const n = +c.dataset.sem;
    c.checked ? feitas.add(n) : feitas.delete(n);
    guardar(chaveFeitas(), [...feitas]);
    c.closest("tr").classList.toggle("feita", c.checked);
    atualizarProgresso();
  });

  $("#est-limpar").addEventListener("click", () => {
    feitas = new Set();
    guardar(chaveFeitas(), []);
    desenharTabela(parseISO(cfgAtual().inicio) || proxSegunda());
    toast("Marcações zeradas");
  });

  function textoPlano() {
    const pl = PL[cfg.plano];
    const c = cfgAtual();
    const ini = parseISO(c.inicio) || proxSegunda();
    const linhas = [`PLANO DE ESTUDO — ${pl.nome}`, pl.banca, `${atual.W} semanas · ${c.horas} h por semana · início ${longa(ini)}`, ""];
    atual.semanas.forEach((s) => {
      const di = addDias(ini, (s.n - 1) * 7);
      linhas.push(`Semana ${s.n} (${curto(di)} a ${curto(addDias(di, 6))}) — ${s.fase}`);
      s.tarefas.forEach((t) => linhas.push("  - " + t.replace(/<[^>]+>/g, "")));
      linhas.push(`  Horas: teoria ${s.h.t} h, questões ${s.h.q} h, revisão ${s.h.r} h · Meta: ${s.meta}`, "");
    });
    return linhas.join("\n");
  }
  $("#est-copiar").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(textoPlano()); toast("Plano copiado"); }
    catch (e) { window.prompt("Copie o plano:", textoPlano()); }
  });
  $("#est-imprimir").addEventListener("click", () => {
    document.body.classList.add("imprimindo");
    window.print();
  });
  window.addEventListener("afterprint", () => document.body.classList.remove("imprimindo"));

  // ======================================================
  //  FLUXOGRAMA INTERATIVO
  // ======================================================
  const NOMES_FLX = {
    piloto: "Rota do piloto",
    concurso: "Rota do concurso (ANAC e NAV Brasil)",
    estudo: "Ciclo de estudo e correção de desvios",
  };
  const TIPOS = { obj: "Objetivo fixo", acao: "Ação", dec: "Decisão", corr: "Correção de rota", chk: "Checkpoint", fim: "Meta atingida" };

  const fxTabs = $("#fluxo-tabs");
  const fxSvg = $("#fluxo-svg");
  const fxInfo = $("#fluxo-info");
  let fxNome = ler("asas.fluxo.atual", "piloto");
  if (!FL[fxNome]) fxNome = "piloto";
  let fxZoom = 0.8;
  let fxBase = 1000;
  let fxArestas = {};
  let fxRotulos = {};
  let fxSel = null;

  fxTabs.innerHTML = Object.keys(NOMES_FLX)
    .map((k) => `<button type="button" class="chip" role="tab" data-fx="${k}">${NOMES_FLX[k]}</button>`)
    .join("");

  function marcarTabs() {
    $$("[data-fx]", fxTabs).forEach((b) => {
      const a = b.dataset.fx === fxNome;
      b.classList.toggle("ativo", a);
      b.setAttribute("aria-selected", a);
    });
  }

  const chaveAqui = () => `asas.fluxo.aqui.${fxNome}`;

  function tipoDoNo(g) {
    for (const t of Object.keys(TIPOS)) if (g.classList.contains(t)) return t;
    return "acao";
  }

  function aplicarZoom() {
    const svg = fxSvg.querySelector("svg");
    if (!svg) return;
    svg.style.width = Math.round(fxBase * fxZoom) + "px";
    svg.style.maxWidth = "none";
    svg.style.height = "auto";
  }

  function ajustarZoom() {
    const w = fxSvg.clientWidth - 16;
    if (w > 0) { fxZoom = Math.min(1.1, Math.max(0.45, w / fxBase)); aplicarZoom(); }
  }

  function carregarFluxo(nome, manterInfo) {
    fxNome = nome;
    guardar("asas.fluxo.atual", nome);
    marcarTabs();
    fxSvg.innerHTML = FL[nome];
    const svg = fxSvg.querySelector("svg");
    if (!svg) return;
    svg.removeAttribute("width");
    const vb = svg.viewBox && svg.viewBox.baseVal;
    fxBase = vb && vb.width ? vb.width : 1000;
    ajustarZoom();

    // arestas e rótulos
    fxArestas = {};
    fxRotulos = {};
    $$("[id]", svg).forEach((el) => {
      const m = /(?:^|-)L_([A-Za-z0-9]+)_([A-Za-z0-9]+)_\d+$/.exec(el.id);
      if (m && el.tagName.toLowerCase() === "path") (fxArestas[m[1]] = fxArestas[m[1]] || []).push({ to: m[2], id: "L_" + m[1] + "_" + m[2] });
    });
    $$(".edgeLabel .label[data-id]", svg).forEach((l) => { fxRotulos[l.dataset.id.replace(/_\d+$/, "")] = l.textContent.trim(); });

    // nós
    $$("g.node", svg).forEach((g) => {
      const m = /flowchart-(.+)-\d+$/.exec(g.id);
      if (!m) return;
      g.dataset.nid = m[1];
      g.setAttribute("tabindex", "0");
      g.setAttribute("role", "button");
      g.setAttribute("aria-label", g.textContent.trim());
    });

    const aqui = ler(chaveAqui(), null);
    if (aqui) marcarAqui(aqui);
    if (!manterInfo) {
      const alvo = aqui || "OBJ";
      selecionar(alvo, !!aqui);
    }
  }

  function noPorId(id) { return fxSvg.querySelector(`g.node[data-nid="${id}"]`); }

  function marcarAqui(id) {
    $$("g.node.aqui", fxSvg).forEach((g) => g.classList.remove("aqui"));
    const g = noPorId(id);
    if (g) g.classList.add("aqui");
  }

  function selecionar(id, rolar) {
    const g = noPorId(id);
    if (!g) return;
    $$("g.node.sel", fxSvg).forEach((x) => x.classList.remove("sel"));
    g.classList.add("sel");
    fxSel = id;
    const tipo = tipoDoNo(g);
    const rotulo = g.textContent.trim().replace(/\s+/g, " ");
    const info = (INFO[fxNome] && INFO[fxNome][id]) || { o: "", e: "" };
    const saidas = (fxArestas[id] || []).map((a) => {
      const alvo = noPorId(a.to);
      const nome = alvo ? alvo.textContent.trim().replace(/\s+/g, " ") : a.to;
      const lab = fxRotulos[a.id];
      return `<li><button type="button" class="via" data-vai="${a.to}">${lab ? `<b>${esc(lab)}</b> → ` : "→ "}${esc(nome)}</button></li>`;
    }).join("");
    const aquiAtual = ler(chaveAqui(), null) === id;

    fxInfo.innerHTML = `
      <span class="tag-tipo t-${tipo}">${TIPOS[tipo]}</span>
      <h4>${esc(rotulo)}</h4>
      ${info.o ? `<p><strong>O que fazer:</strong> ${esc(info.o)}</p>` : ""}
      ${info.e ? `<p><strong>Se não der certo:</strong> ${esc(info.e)}</p>` : ""}
      ${saidas ? `<h5>Vias a partir daqui</h5><ul class="vias">${saidas}</ul>` : `<p class="legenda">Fim desta via.</p>`}
      <div class="fx-acoes">
        <button type="button" class="btn-peq" data-aqui="${id}">${aquiAtual ? "Tirar “Estou aqui”" : "📍 Estou aqui"}</button>
      </div>`;

    if (rolar) {
      const r = g.getBoundingClientRect();
      const c = fxSvg.getBoundingClientRect();
      fxSvg.scrollTo({ top: fxSvg.scrollTop + (r.top - c.top) - c.height / 3, left: fxSvg.scrollLeft + (r.left - c.left) - c.width / 2, behavior: "smooth" });
    }
  }

  fxSvg.addEventListener("click", (e) => {
    const g = e.target.closest("g.node");
    if (g && g.dataset.nid) selecionar(g.dataset.nid);
  });
  fxSvg.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const g = e.target.closest && e.target.closest("g.node");
    if (g && g.dataset.nid) { e.preventDefault(); selecionar(g.dataset.nid); }
  });

  fxInfo.addEventListener("click", (e) => {
    const v = e.target.closest("[data-vai]");
    if (v) { selecionar(v.dataset.vai, true); return; }
    const a = e.target.closest("[data-aqui]");
    if (a) {
      const id = a.dataset.aqui;
      if (ler(chaveAqui(), null) === id) { guardar(chaveAqui(), null); marcarAqui("__nenhum__"); toast("Marcação removida"); }
      else { guardar(chaveAqui(), id); marcarAqui(id); toast("Você está aqui. A marcação fica salva."); }
      selecionar(id);
    }
  });

  fxTabs.addEventListener("click", (e) => {
    const b = e.target.closest("[data-fx]");
    if (b) carregarFluxo(b.dataset.fx);
  });
  $("#fz-mais").addEventListener("click", () => { fxZoom = Math.min(2, fxZoom * 1.2); aplicarZoom(); });
  $("#fz-menos").addEventListener("click", () => { fxZoom = Math.max(0.3, fxZoom / 1.2); aplicarZoom(); });
  $("#fz-ajusta").addEventListener("click", ajustarZoom);

  // ---- ativação ao abrir as abas ----------------------------------
  let fluxoCarregado = false;
  function aoMostrar(id) {
    if (id === "fluxo") {
      if (!fluxoCarregado) { carregarFluxo(fxNome); fluxoCarregado = true; }
      else ajustarZoom();
    }
    if (id === "estudo" && !atual) render();
  }
  ["estudo", "fluxo"].forEach((id) => {
    const el = document.getElementById(id);
    new MutationObserver(() => { if (!el.hidden) aoMostrar(id); }).observe(el, { attributes: true, attributeFilter: ["hidden"] });
  });

  // chamadas para ação (faixa de destaque)
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-ir]");
    if (!b) return;
    abrirAba(b.dataset.ir);
    document.getElementById(b.dataset.ir).scrollIntoView({ behavior: "smooth", block: "start" });
  });

  // ---- início --------------------------------------------------------
  aplicarControles();
  render();
  marcarTabs();
  if (!document.getElementById("fluxo").hidden) aoMostrar("fluxo");
})();
