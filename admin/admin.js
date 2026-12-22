/* =================================================================
   Painel do portfólio
   Lê e grava content.json (e as fotos) direto no repositório do
   GitHub, usando a API do GitHub com uma chave pessoal (token).
   Cada "Publicar" vira um único commit; o GitHub Pages atualiza
   o site sozinho em cerca de 1 minuto.
   ================================================================= */

const LS_KEY = 'portfolio-admin';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));

const CORES_PADRAO = { floresta: '#1f3d2b', musgo: '#3f6b4a', salvia: '#9cb89a', menta: '#d6e6d2', creme: '#f5f1e8', tinta: '#1a2a20' };
const CORES_INFO = {
  floresta: ['Verde escuro', 'Fundo do reel e contato, títulos'],
  musgo: ['Verde médio', 'Destaques e rótulos'],
  salvia: ['Verde claro', 'Detalhes e bordas'],
  menta: ['Verde clarinho', 'Fundo dos bastidores'],
  creme: ['Fundo', 'Cor de fundo geral'],
  tinta: ['Texto', 'Cor do texto corrido'],
};

const S = {
  cfg: null,          // { owner, repo, branch, token }
  content: null,      // conteúdo sendo editado
  original: null,     // conteúdo publicado
  pendentes: new Map(), // caminho -> base64 (fotos novas ainda não publicadas)
  previas: new Map(),   // caminho -> dataURL (para mostrar a foto antes do site atualizar)
  aba: 'inicio',
  aberto: null,       // projeto aberto na lista
};

/* ---------------- GitHub ---------------- */
async function api(path, opts = {}) {
  const r = await fetch(`https://api.github.com/repos/${S.cfg.owner}/${S.cfg.repo}${path}`, {
    ...opts,
    headers: {
      Authorization: `Bearer ${S.cfg.token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  if (!r.ok) {
    const corpo = await r.json().catch(() => ({}));
    const e = new Error(corpo.message || r.statusText);
    e.status = r.status;
    throw e;
  }
  return r.status === 204 ? null : r.json();
}
const post = (path, body, method = 'POST') => api(path, { method, body: JSON.stringify(body) });

const b64encode = str => {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};
const b64decode = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));

const urlSite = () => {
  const { owner, repo } = S.cfg;
  return repo.toLowerCase() === `${owner.toLowerCase()}.github.io` ? `https://${repo}/` : `https://${owner}.github.io/${repo}/`;
};
const urlImagem = p => !p ? '' : S.previas.get(p) || (/^https?:/.test(p) ? p : `https://raw.githubusercontent.com/${S.cfg.owner}/${S.cfg.repo}/${S.cfg.branch}/${p}`);

/* ---------------- Entrar / sair ---------------- */
function preencherLogin() {
  const f = $('#login-form');
  const salvo = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
  // Tenta adivinhar usuário e repositório pelo endereço (usuario.github.io/repo/admin/)
  if (location.hostname.endsWith('.github.io')) {
    f.owner.value = location.hostname.split('.')[0];
    const seg = location.pathname.split('/').filter(Boolean);
    f.repo.value = seg.length > 1 ? seg[0] : location.hostname;
  }
  if (salvo) Object.entries(salvo).forEach(([k, v]) => f[k] && (f[k].value = v));
  return salvo;
}

async function entrar(cfg) {
  S.cfg = cfg;
  const repo = await api('');
  if (!repo.permissions?.push) throw new Error('Essa chave não tem permissão para editar o repositório (precisa de "Contents: Read and write").');
  const arq = await api(`/contents/content.json?ref=${encodeURIComponent(cfg.branch)}`);
  S.content = JSON.parse(b64decode(arq.content));
  normalizar(S.content);
  S.original = clone(S.content);
  localStorage.setItem(LS_KEY, JSON.stringify(cfg));
  $('#login').hidden = true;
  $('#app').hidden = false;
  $('#ver-site').href = urlSite();
  render();
}

function normalizar(c) {
  c.site ??= {}; c.hero ??= {}; c.reel ??= {}; c.sobre ??= {}; c.contato ??= {};
  c.cores = { ...CORES_PADRAO, ...(c.cores || {}) };
  c.projetos ??= {}; c.projetos.itens ??= [];
  c.projetos.itens.forEach(p => { p.creditos ??= []; p.stills ??= []; });
  c.bastidores ??= {}; c.bastidores.fotos ??= [];
  c.sobre.kit ??= []; c.contato.redes ??= [];
  c.assistentes ??= { rotulo: 'Equipe', titulo: 'Assistentes de *foto*' };
  c.assistentes.itens ??= [];
}

$('#login-form').addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target;
  const cfg = { owner: f.owner.value.trim(), repo: f.repo.value.trim(), branch: f.branch.value.trim() || 'main', token: f.token.value.trim() };
  const btn = f.querySelector('button');
  btn.disabled = true; btn.textContent = 'Entrando…';
  $('#login-erro').textContent = '';
  try { await entrar(cfg); }
  catch (err) {
    $('#login-erro').textContent = mensagemErro(err);
  } finally { btn.disabled = false; btn.textContent = 'Entrar'; }
});

$('#sair').onclick = () => {
  if (sujo() && !confirm('Há alterações não publicadas. Sair mesmo assim?')) return;
  localStorage.removeItem(LS_KEY);
  location.reload();
};

function mensagemErro(err) {
  if (err.status === 401) return 'Chave inválida ou expirada. Gere uma nova no GitHub.';
  if (err.status === 404) return 'Repositório ou arquivo não encontrado. Confira usuário, repositório e branch (e se a chave tem acesso a esse repositório).';
  if (err.status === 403) return 'O GitHub recusou: a chave não tem permissão suficiente.';
  if (err.status === 409) return 'O repositório mudou enquanto você editava. Tente publicar de novo.';
  return err.message || 'Algo deu errado.';
}

/* ---------------- Estado ---------------- */
const sujo = () => JSON.stringify(S.content) !== JSON.stringify(S.original);
function atualizarEstado() {
  const d = sujo();
  $('#estado').textContent = d ? 'Alterações não publicadas' : 'Tudo publicado';
  $('#estado').classList.toggle('sujo', d);
  $('#publicar').disabled = !d;
  $('#desfazer').hidden = !d;
}
addEventListener('beforeunload', e => { if (S.content && sujo()) { e.preventDefault(); e.returnValue = ''; } });

const get = p => p.split('.').reduce((o, k) => o?.[k], S.content);
function set(p, v) {
  const ks = p.split('.'); const ult = ks.pop();
  ks.reduce((o, k) => o[k], S.content)[ult] = v;
  atualizarEstado();
}

let toastT;
function toast(msg, erro = false) {
  const t = $('#toast');
  t.textContent = msg; t.classList.toggle('erro', erro); t.classList.add('ver');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('ver'), erro ? 7000 : 3500);
}

/* ---------------- Componentes ---------------- */
function campo(rotulo, path, { tipo = 'text', dica = '', ph = '' } = {}) {
  const v = esc(get(path));
  const ctrl = tipo === 'textarea'
    ? `<textarea data-bind="${path}" placeholder="${esc(ph)}">${v}</textarea>`
    : `<input type="${tipo}" data-bind="${path}" value="${v}" placeholder="${esc(ph)}">`;
  return `<label class="campo">${rotulo}${ctrl}${dica ? `<span class="dica">${dica}</span>` : ''}</label>`;
}
const DICA_DESTAQUE = 'Coloque uma palavra entre *asteriscos* para ela aparecer em itálico verde.';

function campoImagem(rotulo, path, { retrato = false, dica = '' } = {}) {
  const v = get(path);
  return `<div class="campo"><label>${rotulo}</label>
    <div class="imagem">
      <div class="miniatura${retrato ? ' retrato' : ''}" style="${v ? `background-image:url('${esc(urlImagem(v))}')` : ''}">${v ? '' : 'sem foto'}</div>
      <div class="acoes">
        <button class="btn-secundario" data-acao="escolher-foto" data-path="${path}">${v ? 'Trocar foto' : 'Escolher foto'}</button>
        ${v ? `<button class="btn-secundario" data-acao="limpar" data-path="${path}">Remover</button>` : ''}
      </div>
    </div>${dica ? `<span class="dica">${dica}</span>` : ''}</div>`;
}

function botoesOrdem(path, i, total) {
  return `<button class="icone" title="Mover para cima" data-acao="mover" data-path="${path}" data-i="${i}" data-dir="-1" ${i === 0 ? 'disabled' : ''}>↑</button>
    <button class="icone" title="Mover para baixo" data-acao="mover" data-path="${path}" data-i="${i}" data-dir="1" ${i === total - 1 ? 'disabled' : ''}>↓</button>
    <button class="icone perigo" title="Excluir" data-acao="remover" data-path="${path}" data-i="${i}">✕</button>`;
}

function galeriaFotos(path, { comLegenda = false } = {}) {
  const lista = get(path);
  return `<div class="fotos">
    ${lista.map((f, i) => {
      const src = typeof f === 'string' ? f : f.src;
      return `<div class="foto">
        <div class="miniatura" style="background-image:url('${esc(urlImagem(src))}')"></div>
        ${comLegenda ? `<input data-bind="${path}.${i}.legenda" value="${esc(f.legenda)}" placeholder="Legenda (opcional)">` : ''}
        <div class="botoes">
          <span><button class="icone" title="Para trás" data-acao="mover" data-path="${path}" data-i="${i}" data-dir="-1" ${i === 0 ? 'disabled' : ''}>←</button>
          <button class="icone" title="Para frente" data-acao="mover" data-path="${path}" data-i="${i}" data-dir="1" ${i === lista.length - 1 ? 'disabled' : ''}>→</button></span>
          <button class="icone perigo" title="Excluir" data-acao="remover" data-path="${path}" data-i="${i}">✕</button>
        </div></div>`;
    }).join('')}
    <button class="foto-add" data-acao="adicionar-fotos" data-path="${path}" data-formato="${comLegenda ? 'obj' : 'str'}">+ Adicionar fotos</button>
  </div>`;
}

/* ---------------- Abas ---------------- */
const ABAS = {
  inicio: ['Início', () => `
    <h2>Início</h2><p class="dica">A primeira tela do site e informações gerais.</p>
    <div class="bloco"><h3>Capa</h3>
      ${campoImagem('Foto de fundo', 'hero.imagem', { dica: 'Use a melhor foto ou still, na horizontal. A foto é reduzida automaticamente.' })}
      <div class="grade">${campo('Título', 'hero.titulo')}${campo('Destaque em itálico (linha de baixo)', 'hero.destaque', { ph: 'ex: luz e silêncio' })}</div>
      ${campo('Subtítulo', 'hero.subtitulo')}
    </div>
    <div class="bloco"><h3>Geral</h3>
      ${campo('Seu nome (aparece no topo do site)', 'site.nome')}
      ${campo('Descrição para o Google', 'site.descricao', { dica: 'Uma frase curta que aparece nos resultados de busca.' })}
      ${campo('Texto do rodapé', 'site.rodape')}
    </div>`],

  reel: ['Showreel', () => `
    <h2>Showreel</h2><p class="dica">Se não houver vídeo, a seção fica escondida no site.</p>
    <div class="bloco">
      <div class="grade">${campo('Rótulo', 'reel.rotulo')}${campo('Título', 'reel.titulo', { dica: DICA_DESTAQUE })}</div>
      ${campo('Link do vídeo', 'reel.video', { tipo: 'url', ph: 'https://youtube.com/watch?v=… ou https://vimeo.com/…', dica: 'Pode colar o link normal do YouTube, Vimeo ou Google Drive.' })}
      <div class="video-previa" id="previa-reel">${previaVideo(S.content.reel.video)}</div>
    </div>`],

  projetos: ['Projetos', () => {
    const itens = S.content.projetos.itens;
    return `
    <h2>Projetos</h2><p class="dica">Clique num projeto para editar. Use as setas para mudar a ordem no site.</p>
    <div class="bloco"><div class="grade">${campo('Rótulo', 'projetos.rotulo')}${campo('Título', 'projetos.titulo', { dica: DICA_DESTAQUE })}</div></div>
    <div class="lista">
      ${itens.map((p, i) => `
        <div class="item${S.aberto === i ? ' aberto' : ''}">
          <div class="item-topo">
            <div class="miniatura" style="${p.capa ? `background-image:url('${esc(urlImagem(p.capa))}')` : ''}"></div>
            <div class="info" data-acao="abrir" data-i="${i}">
              <strong>${esc(p.titulo) || 'Sem título'}</strong>
              <small>${[p.tipo, p.ano].filter(Boolean).map(esc).join(' · ')}</small>
            </div>
            <div class="botoes">${botoesOrdem('projetos.itens', i, itens.length)}</div>
          </div>
          ${S.aberto === i ? editorProjeto(i) : ''}
        </div>`).join('')}
      <button class="btn-add" data-acao="novo-projeto">+ Novo projeto</button>
    </div>`;
  }],

  bastidores: ['Bastidores', () => `
    <h2>Bastidores</h2><p class="dica">Fotos suas trabalhando no set. Sem fotos, a seção fica escondida.</p>
    <div class="bloco"><div class="grade">${campo('Rótulo', 'bastidores.rotulo')}${campo('Título', 'bastidores.titulo', { dica: DICA_DESTAQUE })}</div></div>
    <div class="bloco"><h3>Fotos</h3>
      <p class="dica">Dá para escolher várias de uma vez.</p>
      ${galeriaFotos('bastidores.fotos', { comLegenda: true })}
    </div>`],

  assistentes: ['Assistências', () => {
    const itens = S.content.assistentes.itens;
    return `
    <h2>Assistências de foto</h2><p class="dica">Use as setas para mudar a ordem. Sem ninguém cadastrado, a aba fica escondida no site.</p>
    <div class="bloco"><div class="grade">${campo('Rótulo', 'assistentes.rotulo')}${campo('Título', 'assistentes.titulo', { dica: DICA_DESTAQUE })}</div></div>
    ${itens.map((a, i) => `<div class="bloco">
      <div class="botoes">${botoesOrdem('assistentes.itens', i, itens.length)}</div>
      ${campoImagem('Foto', `assistentes.itens.${i}.foto`, { retrato: true })}
      <div class="grade">${campo('Nome', `assistentes.itens.${i}.nome`)}${campo('Função', `assistentes.itens.${i}.funcao`, { ph: '1ª assistente de câmera' })}</div>
      ${campo('Instagram (opcional)', `assistentes.itens.${i}.instagram`, { ph: '@usuario' })}
    </div>`).join('')}
    <button class="btn-add" data-acao="novo-assistente">+ Novo assistente</button>`;
  }],

  sobre: ['Sobre', () => `
    <h2>Sobre</h2><p class="dica">Sua apresentação.</p>
    <div class="bloco">
      ${campoImagem('Sua foto', 'sobre.foto', { retrato: true, dica: 'De preferência na vertical.' })}
      <div class="grade">${campo('Rótulo', 'sobre.rotulo')}${campo('Título', 'sobre.titulo', { dica: DICA_DESTAQUE })}</div>
      ${campo('Primeiro texto', 'sobre.texto1', { tipo: 'textarea', dica: 'Deixe uma linha em branco para começar outro parágrafo.' })}
      ${campo('Segundo texto (depois do * * *)', 'sobre.texto2', { tipo: 'textarea' })}
    </div>
    <div class="bloco"><h3>Equipamentos e habilidades</h3>
      <div class="tags">${S.content.sobre.kit.map((k, i) => `<span class="tag">${esc(k)}<button title="Remover" data-acao="remover" data-path="sobre.kit" data-i="${i}" data-sem-confirmar>✕</button></span>`).join('')}</div>
      <form class="tag-nova" data-acao-form="nova-tag"><input name="t" placeholder="ex: Blackmagic Pocket 6K"><button class="btn-secundario">Adicionar</button></form>
    </div>`],

  contato: ['Contato', () => `
    <h2>Contato</h2><p class="dica">Redes sem link não aparecem no site.</p>
    <div class="bloco">
      <div class="grade">${campo('Rótulo', 'contato.rotulo')}${campo('Título', 'contato.titulo', { dica: DICA_DESTAQUE })}</div>
      ${campo('E-mail', 'contato.email', { tipo: 'email' })}
    </div>
    <div class="bloco"><h3>Redes</h3>
      <div class="lista">
        ${S.content.contato.redes.map((r, i) => `<div class="linha-par">
          <input data-bind="contato.redes.${i}.nome" value="${esc(r.nome)}" placeholder="Nome (ex: Instagram)">
          <input type="url" data-bind="contato.redes.${i}.url" value="${esc(r.url)}" placeholder="https://…">
          <button class="icone perigo" title="Excluir" data-acao="remover" data-path="contato.redes" data-i="${i}">✕</button></div>`).join('')}
        <button class="btn-add" data-acao="nova-rede">+ Nova rede</button>
      </div>
    </div>`],

  aparencia: ['Cores', () => {
    const c = S.content.cores;
    return `
    <h2>Cores</h2><p class="dica">Ajuste a paleta do site. A prévia abaixo mostra como fica.</p>
    <div class="bloco">
      <div class="cores">${Object.keys(CORES_PADRAO).map(k => `
        <label class="cor"><input type="color" data-bind="cores.${k}" value="${esc(c[k])}">
          <div><strong>${CORES_INFO[k][0]}</strong><span>${CORES_INFO[k][1]}</span></div></label>`).join('')}
      </div>
      <div class="amostra" id="amostra">${amostra()}</div>
      <div><button class="btn-secundario" data-acao="cores-padrao">Voltar às cores originais</button></div>
    </div>`;
  }],
};

function editorProjeto(i) {
  const b = `projetos.itens.${i}`;
  const p = get(b);
  return `<div class="item-corpo">
    <div class="grade">${campo('Título', `${b}.titulo`)}${campo('Ano', `${b}.ano`)}</div>
    <div class="grade">${campo('Tipo', `${b}.tipo`, { ph: 'Curta-metragem, Videoclipe…' })}${campo('Sua função', `${b}.funcao`, { ph: 'Direção de Fotografia' })}</div>
    ${campoImagem('Capa', `${b}.capa`, { dica: 'Formato de cinema (bem horizontal) fica mais bonito.' })}
    ${campo('Sinopse / proposta visual', `${b}.sinopse`, { tipo: 'textarea' })}
    ${campo('Link do vídeo (opcional)', `${b}.video`, { tipo: 'url', ph: 'YouTube, Vimeo ou Google Drive', dica: 'Se tiver vídeo, ele aparece no lugar da capa quando o projeto é aberto.' })}
    <div class="campo"><label>Créditos</label>
      <div class="lista">
        ${p.creditos.map((c, j) => `<div class="linha-par">
          <input data-bind="${b}.creditos.${j}.rotulo" value="${esc(c.rotulo)}" placeholder="Função (ex: Direção)">
          <input data-bind="${b}.creditos.${j}.valor" value="${esc(c.valor)}" placeholder="Nome">
          <button class="icone perigo" title="Excluir" data-acao="remover" data-path="${b}.creditos" data-i="${j}" data-sem-confirmar>✕</button></div>`).join('')}
        <button class="btn-add" data-acao="novo-credito" data-path="${b}.creditos">+ Crédito</button>
      </div>
    </div>
    <div class="campo"><label>Stills</label>${galeriaFotos(`${b}.stills`)}</div>
    <div><button class="btn-secundario" data-acao="abrir" data-i="${i}">Fechar projeto</button></div>
  </div>`;
}

function previaVideo(url) {
  const m = url && (url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/));
  const v = url && url.match(/vimeo\.com\/(?:video\/)?(\d+)(?:\/([0-9a-f]+))?/);
  const d = url && url.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
  const src = m ? `https://www.youtube.com/embed/${m[1]}` : v ? `https://player.vimeo.com/video/${v[1]}${v[2] ? `?h=${v[2]}` : ''}` : d ? `https://drive.google.com/file/d/${d[1]}/preview` : '';
  return src ? `<iframe src="${esc(src)}" allowfullscreen></iframe>` : '';
}

function amostra() {
  const c = S.content.cores;
  return `<div class="a1" style="background:${c.floresta};color:${c.creme}">O que eu <em style="color:${c.salvia}">enxergo</em> pela lente</div>
    <div class="a2" style="background:${c.creme};color:${c.tinta}">Texto corrido
      <span style="border-color:${c.salvia};color:${c.floresta}">Iluminação</span>
      <b style="color:${c.musgo};font-size:.75rem;letter-spacing:.2em">PROJETOS</b></div>
    <div class="a2" style="background:${c.menta};color:${c.floresta}">Fundo dos bastidores</div>`;
}

/* ---------------- Render ---------------- */
function render() {
  $('#abas').innerHTML = Object.entries(ABAS).map(([k, [nome]]) =>
    `<button data-aba="${k}" class="${S.aba === k ? 'ativa' : ''}">${nome}</button>`).join('');
  const y = scrollY;
  $('#conteudo').innerHTML = ABAS[S.aba][1]();
  scrollTo(0, y);
  atualizarEstado();
}

$('#abas').addEventListener('click', e => {
  const b = e.target.closest('[data-aba]');
  if (!b) return;
  S.aba = b.dataset.aba; S.aberto = null;
  render(); scrollTo(0, 0);
  document.querySelector('.lateral').classList.remove('aberta');
});
$('#menu-abas').onclick = e => { e.stopPropagation(); document.querySelector('.lateral').classList.toggle('aberta'); };
document.addEventListener('click', e => { if (!e.target.closest('.lateral')) document.querySelector('.lateral')?.classList.remove('aberta'); });

// Digitação nos campos
$('#conteudo').addEventListener('input', e => {
  const el = e.target.closest('[data-bind]');
  if (!el) return;
  set(el.dataset.bind, el.value);
  if (el.dataset.bind.startsWith('cores.')) $('#amostra').innerHTML = amostra();
});
$('#conteudo').addEventListener('change', e => {
  if (e.target.dataset.bind === 'reel.video') $('#previa-reel').innerHTML = previaVideo(e.target.value);
});

// Botões
const ACOES = {
  abrir: d => { S.aberto = S.aberto === +d.i ? null : +d.i; render(); },
  mover: d => {
    const lista = get(d.path), i = +d.i, j = i + +d.dir;
    [lista[i], lista[j]] = [lista[j], lista[i]];
    if (d.path === 'projetos.itens' && S.aberto !== null) S.aberto = S.aberto === i ? j : S.aberto === j ? i : S.aberto;
    render();
  },
  remover: d => {
    if (d.semConfirmar === undefined && !confirm('Excluir este item?')) return;
    get(d.path).splice(+d.i, 1);
    if (d.path === 'projetos.itens') S.aberto = null;
    render();
  },
  limpar: d => { set(d.path, ''); render(); },
  'novo-projeto': () => {
    S.content.projetos.itens.unshift({ titulo: 'Novo projeto', ano: String(new Date().getFullYear()), tipo: '', funcao: 'Direção de Fotografia', capa: '', sinopse: '', creditos: [{ rotulo: 'Direção', valor: '' }], stills: [], video: '' });
    S.aberto = 0; render();
  },
  'novo-assistente': () => { S.content.assistentes.itens.push({ nome: '', funcao: '', instagram: '', foto: '' }); render(); },
  'novo-credito': d => { get(d.path).push({ rotulo: '', valor: '' }); render(); },
  'nova-rede': () => { S.content.contato.redes.push({ nome: '', url: '' }); render(); },
  'cores-padrao': () => { S.content.cores = { ...CORES_PADRAO }; render(); },
  'escolher-foto': d => escolherArquivos(false, async ([f]) => { set(d.path, await adicionarFoto(f)); }),
  'adicionar-fotos': d => escolherArquivos(true, async fs => {
    for (const f of fs) {
      const p = await adicionarFoto(f);
      get(d.path).push(d.formato === 'obj' ? { src: p, legenda: '' } : p);
    }
  }),
};
$('#conteudo').addEventListener('click', e => {
  const b = e.target.closest('[data-acao]');
  if (!b) return;
  e.preventDefault();
  ACOES[b.dataset.acao]?.(b.dataset);
});
$('#conteudo').addEventListener('submit', e => {
  const f = e.target.closest('[data-acao-form="nova-tag"]');
  if (!f) return;
  e.preventDefault();
  const t = f.t.value.trim();
  if (t) { S.content.sobre.kit.push(t); render(); $('.tag-nova input')?.focus(); }
});

$('#desfazer').onclick = () => {
  if (!confirm('Descartar todas as alterações que ainda não foram publicadas?')) return;
  S.content = clone(S.original); S.aberto = null; render();
};

/* ---------------- Fotos ---------------- */
function escolherArquivos(multiplos, cb) {
  const inp = $('#arquivo');
  inp.multiple = multiplos; inp.value = '';
  inp.onchange = async () => {
    const fs = [...inp.files];
    if (!fs.length) return;
    toast(fs.length > 1 ? `Preparando ${fs.length} fotos…` : 'Preparando foto…');
    try { await cb(fs); render(); toast('Foto pronta. Lembre de publicar!'); }
    catch (err) { toast(err.message, true); render(); }
  };
  inp.click();
}

const slug = s => s.replace(/\.[^.]+$/, '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'foto';

// Reduz a foto (máx. 2400px) e converte para JPG, para o site ficar leve
async function adicionarFoto(file, max = 2400) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, falha) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => falha(new Error(`Não consegui abrir "${file.name}". Use fotos JPG ou PNG (fotos HEIC do iPhone precisam ser convertidas).`));
      i.src = url;
    });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const dataUrl = c.toDataURL('image/jpeg', 0.85);
    const caminho = `img/uploads/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}-${slug(file.name)}.jpg`;
    S.pendentes.set(caminho, dataUrl.split(',')[1]);
    S.previas.set(caminho, dataUrl);
    return caminho;
  } finally { URL.revokeObjectURL(url); }
}

function coletarImagens(o, acc = new Set()) {
  if (typeof o === 'string') { if (o.startsWith('img/')) acc.add(o); }
  else if (o && typeof o === 'object') Object.values(o).forEach(v => coletarImagens(v, acc));
  return acc;
}

/* ---------------- Publicar (um único commit) ---------------- */
$('#publicar').onclick = async () => {
  const btn = $('#publicar');
  btn.disabled = true;
  const status = t => { btn.textContent = t; };
  try {
    const usadas = coletarImagens(S.content);
    const antes = coletarImagens(S.original);
    const novas = [...S.pendentes].filter(([p]) => usadas.has(p));
    const apagar = [...antes].filter(p => !usadas.has(p) && p.startsWith('img/uploads/'));

    status('Conectando…');
    const ref = await api(`/git/ref/heads/${encodeURIComponent(S.cfg.branch)}`);
    const base = ref.object.sha;
    const commitBase = await api(`/git/commits/${base}`);

    const arvore = [];
    for (const [n, [p, b64]] of novas.entries()) {
      status(`Enviando foto ${n + 1}/${novas.length}…`);
      const blob = await post('/git/blobs', { content: b64, encoding: 'base64' });
      arvore.push({ path: p, mode: '100644', type: 'blob', sha: blob.sha });
    }
    status('Salvando…');
    const json = JSON.stringify(S.content, null, 2) + '\n';
    const blobJson = await post('/git/blobs', { content: b64encode(json), encoding: 'base64' });
    arvore.push({ path: 'content.json', mode: '100644', type: 'blob', sha: blobJson.sha });
    apagar.forEach(p => arvore.push({ path: p, mode: '100644', type: 'blob', sha: null }));

    const tree = await post('/git/trees', { base_tree: commitBase.tree.sha, tree: arvore });
    const commit = await post('/git/commits', { message: 'Atualiza o portfólio pelo painel', tree: tree.sha, parents: [base] });
    await post(`/git/refs/heads/${encodeURIComponent(S.cfg.branch)}`, { sha: commit.sha }, 'PATCH');

    S.original = clone(S.content);
    S.pendentes.clear();
    toast('Publicado! O site atualiza em cerca de 1 minuto.');
  } catch (err) {
    toast(mensagemErro(err), true);
  } finally {
    btn.textContent = 'Publicar alterações';
    atualizarEstado();
  }
};

/* ---------------- Início ---------------- */
const salvo = preencherLogin();
if (salvo?.token) entrar(salvo).catch(err => { $('#login-erro').textContent = mensagemErro(err); });
