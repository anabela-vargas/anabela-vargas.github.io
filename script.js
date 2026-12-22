/* =================================================================
   Este arquivo NÃO precisa ser editado.
   Todo o conteúdo do site vem de content.json, que é editado
   pelo painel em /admin.
   ================================================================= */

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// *palavra* vira itálico verde (o destaque do título)
const destaque = s => esc(s).replace(/\*(.+?)\*/g, '<em>$1</em>');
// linhas em branco separam parágrafos
const paragrafos = s => String(s || '').split(/\n\s*\n/).map(t => t.trim()).filter(Boolean)
  .map(t => `<p>${esc(t).replace(/\n/g, '<br>')}</p>`).join('');

// Aceita link normal do YouTube / Vimeo / Google Drive e converte para o player
function embed(url) {
  if (!url) return '';
  url = url.trim();
  let m;
  if ((m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/))) return `https://www.youtube.com/embed/${m[1]}`;
  if ((m = url.match(/vimeo\.com\/(?:video\/)?(\d+)(?:\/([0-9a-f]+))?/))) return `https://player.vimeo.com/video/${m[1]}${m[2] ? `?h=${m[2]}` : ''}`;
  if ((m = url.match(/drive\.google\.com\/file\/d\/([\w-]+)/))) return `https://drive.google.com/file/d/${m[1]}/preview`;
  return url;
}

const img = (src, alt = '') => src ? `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" onerror="this.remove()">` : '';
const frame = (src, alt = '', attrs = '', cls = '') => `<div class="frame${cls ? ' ' + cls : ''}"${attrs}>${img(src, alt)}</div>`;
const iframe = url => `<iframe src="${esc(embed(url))}" allowfullscreen allow="autoplay; fullscreen; picture-in-picture"></iframe>`;

function cabecalho(id, sec) {
  $(`#${id}-rotulo`).textContent = sec.rotulo || '';
  $(`#${id}-titulo`).innerHTML = destaque(sec.titulo);
}

let C; // conteúdo

function render(c) {
  C = c;
  // Cores
  Object.entries(c.cores || {}).forEach(([k, v]) => v && document.documentElement.style.setProperty(`--${k}`, v));

  // Geral
  document.title = `${c.site.nome} — ${c.hero.subtitulo?.split('·')[0].trim() || 'Portfólio'}`;
  document.querySelector('meta[name=description]').content = c.site.descricao || '';
  $('#logo').textContent = c.site.nome;
  $('#rodape').textContent = `${c.site.nome}${c.site.rodape ? ' · ' + c.site.rodape : ''}`;
  $('#ano').textContent = new Date().getFullYear();

  // Hero
  $('#hero-frame').innerHTML = img(c.hero.imagem);
  $('#hero-titulo').innerHTML = `${esc(c.hero.titulo)}${c.hero.destaque ? `<br><em>${esc(c.hero.destaque)}</em>` : ''}`;
  $('#hero-sub').textContent = c.hero.subtitulo || '';

  // Reel (some se não tiver vídeo)
  cabecalho('reel', c.reel);
  $('#reel').hidden = !c.reel.video;
  if (c.reel.video) $('#video').innerHTML = iframe(c.reel.video);

  // Projetos
  cabecalho('projetos', c.projetos);
  const itens = c.projetos.itens || [];
  $('#projetos').hidden = !itens.length;
  $('#grid').innerHTML = itens.map((p, i) => `
    <article class="projeto reveal" data-i="${i}" tabindex="0">
      ${frame(p.capa, p.titulo)}
      <h3>${esc(p.titulo)}</h3>
      <div class="meta">${[p.tipo, p.funcao, p.ano].filter(Boolean).map(esc).join(' · ')}</div>
    </article>`).join('');

  // Bastidores
  cabecalho('bastidores', c.bastidores);
  const fotos = c.bastidores.fotos || [];
  $('#bastidores').hidden = !fotos.length;
  $('#galeria').innerHTML = fotos.map((f, i) => frame(f.src, f.legenda || 'Bastidores', ` data-i="${i}"`, 'reveal')).join('');

  // Assistentes de foto (some se não tiver ninguém com nome ou foto)
  const assist = c.assistentes || {};
  cabecalho('assistentes', { rotulo: assist.rotulo ?? 'Equipe', titulo: assist.titulo ?? 'Assistentes de *foto*' });
  const pessoas = (assist.itens || []).filter(a => a.nome || a.foto);
  $('#assistentes').hidden = !pessoas.length;
  $('#assistentes-lista').innerHTML = pessoas.map(a => {
    const v = (a.instagram || '').trim();
    const user = v.replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '').replace(/^@/, '').split(/[/?#]/)[0];
    return `<li class="reveal">
      ${frame(a.foto, a.nome)}
      <h3>${esc(a.nome)}</h3>
      <p>${esc(a.funcao)}</p>
      ${user ? `<a href="https://instagram.com/${encodeURIComponent(user)}" target="_blank" rel="noopener">@${esc(user)}</a>` : ''}
    </li>`;
  }).join('');

  // Sobre
  cabecalho('sobre', c.sobre);
  $('#sobre-foto').innerHTML = img(c.sobre.foto, c.site.nome);
  $('#sobre-texto1').innerHTML = paragrafos(c.sobre.texto1);
  $('#sobre-texto2').innerHTML = paragrafos(c.sobre.texto2);
  $('#sobre-divisor').hidden = !c.sobre.texto2;
  $('#sobre-kit').innerHTML = (c.sobre.kit || []).map(k => `<li>${esc(k)}</li>`).join('');

  // Contato
  cabecalho('contato', c.contato);
  const email = $('#contato-email');
  email.hidden = !c.contato.email;
  email.href = `mailto:${c.contato.email}`;
  email.textContent = c.contato.email;
  $('#redes').innerHTML = (c.contato.redes || []).filter(r => r.url)
    .map(r => `<li><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.nome)}</a></li>`).join('');

  // Menu só com as seções visíveis
  $('#menu').innerHTML = [...document.querySelectorAll('section[data-menu]')].filter(s => !s.hidden)
    .map(s => `<li><a href="#${s.id}">${s.dataset.menu}</a></li>`).join('');

  observarReveal();
  document.body.classList.remove('carregando');
}

/* ---------- Modal de projeto ---------- */
const modal = $('#modal');
function abrirProjeto(i) {
  const p = C.projetos.itens[i];
  const creditos = (p.creditos || []).filter(c => c.rotulo || c.valor)
    .map(c => `<dt>${esc(c.rotulo)}</dt><dd>${esc(c.valor)}</dd>`).join('');
  $('#modal-conteudo').innerHTML = `
    <div class="capa">${p.video
      ? `<div class="video" style="max-width:none;height:100%">${iframe(p.video)}</div>`
      : frame(p.capa, p.titulo, ' style="height:100%"')}</div>
    <div class="modal-body">
      <div class="eyebrow">${[p.tipo, p.ano].filter(Boolean).map(esc).join(' · ')}</div>
      <h2>${esc(p.titulo)}</h2>
      <div class="meta">${esc(p.funcao)}</div>
      <div class="sinopse">${paragrafos(p.sinopse)}</div>
      ${creditos ? `<dl class="creditos">${creditos}</dl>` : ''}
      <div class="stills">${(p.stills || []).map(s => frame(s)).join('')}</div>
    </div>`;
  modal.classList.add('open');
  modal.scrollTop = 0;
  document.body.style.overflow = 'hidden';
}
function fecharProjeto() {
  modal.classList.remove('open');
  document.body.style.overflow = '';
  $('#modal-conteudo').innerHTML = ''; // para o vídeo
}
$('#fechar').onclick = fecharProjeto;
$('#grid').addEventListener('click', e => { const a = e.target.closest('.projeto'); if (a) abrirProjeto(+a.dataset.i); });
$('#grid').addEventListener('keydown', e => { const a = e.target.closest('.projeto'); if (a && e.key === 'Enter') abrirProjeto(+a.dataset.i); });

/* ---------- Lightbox dos bastidores ---------- */
const lightbox = $('#lightbox');
$('#galeria').addEventListener('click', e => {
  const f = e.target.closest('.frame');
  const im = f?.querySelector('img');
  if (!im) return;
  lightbox.querySelector('img').src = im.src;
  lightbox.querySelector('.legenda').textContent = C.bastidores.fotos[+f.dataset.i]?.legenda || '';
  lightbox.classList.add('open');
});
lightbox.onclick = () => lightbox.classList.remove('open');
document.addEventListener('keydown', e => { if (e.key === 'Escape') { fecharProjeto(); lightbox.classList.remove('open'); } });

/* ---------- Botão de e-mail: copia o endereço ---------- */
let avisoEmail;
$('#contato-email').addEventListener('click', async e => {
  e.preventDefault();
  const botao = e.currentTarget, email = C.contato.email;
  try {
    await navigator.clipboard.writeText(email);
    botao.textContent = 'E-mail copiado!';
    clearTimeout(avisoEmail);
    avisoEmail = setTimeout(() => { botao.textContent = email; }, 2000);
  } catch {
    location.href = `mailto:${email}`; // se não der para copiar, abre o app de e-mail
  }
});

/* ---------- Menu mobile ---------- */
const ul = $('#menu');
$('.menu-btn').onclick = () => ul.classList.toggle('open');
ul.addEventListener('click', e => { if (e.target.closest('a')) ul.classList.remove('open'); });

/* ---------- Header sólido ao rolar ---------- */
const header = $('#topo');
const onScroll = () => header.classList.toggle('solid', scrollY > innerHeight * .8);
addEventListener('scroll', onScroll); onScroll();

/* ---------- Animação ao rolar ---------- */
const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { threshold: .12 });
function observarReveal() { document.querySelectorAll('.reveal:not(.in)').forEach(el => io.observe(el)); }

/* ---------- Carrega o conteúdo ---------- */
fetch(`content.json?v=${Date.now()}`, { cache: 'no-store' })
  .then(r => r.json())
  .then(render)
  .catch(err => {
    console.error('Não foi possível carregar content.json', err);
    document.body.classList.remove('carregando');
    document.body.insertAdjacentHTML('afterbegin', '<p style="padding:6rem 2rem;text-align:center">Não foi possível carregar o conteúdo. Se abriu o arquivo direto do computador, use um servidor local (veja o README).</p>');
  });
