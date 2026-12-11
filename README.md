# Portfólio — Anabela Vargas

Site de portfólio de direção de fotografia, com painel para editar tudo sem mexer em código.

- **Site:** `https://SEU-USUARIO.github.io/portfolio/`
- **Painel:** `https://SEU-USUARIO.github.io/portfolio/admin/`

Pelo painel dá para editar textos, projetos (com capa, stills, créditos e vídeo), fotos de bastidores, a foto "sobre", equipamentos, contatos, redes e até as cores do site.

---

## 1. Colocar o site no ar (uma vez só)

1. Crie uma conta em [github.com](https://github.com) (se ainda não tiver). O nome de usuário aparece no endereço do site.
2. Clique em **+ → New repository**.
   - Nome: `portfolio` (ou outro de sua escolha)
   - Marque **Public**
   - Clique em **Create repository**
3. Na página do repositório vazio, clique em **uploading an existing file**, arraste **todo o conteúdo** desta pasta (os arquivos e as pastas `admin`, `css`, `js`, `img`) e clique em **Commit changes**.
4. Vá em **Settings → Pages**. Em *Branch*, escolha **main** e a pasta **/ (root)** e clique em **Save**.
5. Espere 1 ou 2 minutos. O endereço do site aparece no topo dessa mesma página.

> Dica: se o repositório se chamar `SEU-USUARIO.github.io`, o site fica direto em `https://SEU-USUARIO.github.io/`.

## 2. Criar a chave do painel (uma vez só)

O painel precisa de uma chave para gravar no GitHub. Ela só dá acesso a este repositório.

1. No GitHub, clique na sua foto → **Settings** → **Developer settings** (lá embaixo) → **Personal access tokens → Fine-grained tokens** → **Generate new token**.
2. Preencha:
   - **Token name:** `painel portfólio`
   - **Expiration:** a maior opção disponível (quando vencer é só gerar outra)
   - **Repository access:** *Only select repositories* → escolha `portfolio`
   - **Permissions → Repository permissions → Contents:** **Read and write**
3. Clique em **Generate token** e copie o código (começa com `github_pat_`). Ele só aparece uma vez.

## 3. Usar o painel

1. Abra `https://SEU-USUARIO.github.io/portfolio/admin/`.
2. Usuário e repositório já vêm preenchidos. Cole a chave e clique em **Entrar**. O navegador lembra dos dados.
3. Edite o que quiser. As fotos são reduzidas automaticamente para o site ficar leve.
4. Clique em **Publicar alterações**. Em cerca de 1 minuto o site está atualizado (se não aparecer, recarregue com Ctrl+F5).

Detalhes úteis:
- **Destaque em itálico verde:** nos títulos, coloque a palavra entre asteriscos, por exemplo `O que eu *enxergo* pela lente`.
- **Vídeos:** cole o link normal do YouTube, Vimeo ou Google Drive. Não precisa do link de "incorporar".
- **Parágrafos:** deixe uma linha em branco entre eles.
- Seções sem conteúdo (reel sem vídeo, bastidores sem fotos) somem do site e do menu automaticamente.
- **Desfazer** descarta o que ainda não foi publicado. Tudo que já foi publicado fica no histórico do GitHub, então dá para recuperar qualquer versão antiga.
- Em computador emprestado, clique em **Sair** no final para apagar a chave do navegador.

---

## Para quem for mexer no código

- `content.json`: todo o conteúdo do site (é o arquivo que o painel edita)
- `index.html`, `css/style.css`, `js/script.js`: o site
- `admin/`: o painel (HTML/CSS/JS puro, sem dependências). Usa a API do GitHub para fazer um único commit por publicação com o `content.json` e as fotos novas, que ficam em `img/uploads/`. Fotos que deixam de ser usadas são apagadas no mesmo commit.
- Para testar no computador, rode um servidor local na pasta (`python3 -m http.server`) e abra `http://localhost:8000`. Abrir o `index.html` direto com dois cliques não funciona, porque o navegador bloqueia a leitura do `content.json`.
