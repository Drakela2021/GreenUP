import express from "express";
import session from "express-session";
import cookieParser from "cookie-parser";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { createHmac } from "crypto";

const SIGN_SECRET = process.env.SIGN_SECRET || "greenup-cred-2026";

function signCred(data) {
  const b64 = Buffer.from(JSON.stringify(data)).toString("base64url");
  const sig = createHmac("sha256", SIGN_SECRET)
    .update(b64)
    .digest("hex")
    .slice(0, 20);
  return b64 + "." + sig;
}

function verifyCred(token) {
  if (!token) return null;
  const dot = token.lastIndexOf(".");
  if (dot < 0) return null;
  const b64 = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = createHmac("sha256", SIGN_SECRET)
    .update(b64)
    .digest("hex")
    .slice(0, 20);
  if (sig !== expected) return null;
  try {
    return JSON.parse(Buffer.from(b64, "base64url").toString());
  } catch {
    return null;
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const porta = process.env.PORT || 3000;

const app = express();
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(
  session({
    secret: "greenup-secret-key",
    resave: true,
    saveUninitialized: true,
    cookie: { secure: false, httpOnly: true, maxAge: 1000 * 60 * 15 },
  }),
);

if (!globalThis.__greenup) {
  globalThis.__greenup = {
    clientes: [],
    fornecedores: [],
    nextClienteId: 1,
    nextFornecedorId: 1,
    produtos: [
      {
        id: 1,
        codigoBarras: "7891234560001",
        descricao: "Banana Prata (kg)",
        precoCusto: "1.50",
        precoVenda: "3.49",
        dataValidade: "2026-06-10",
        qtdEstoque: "150",
        fabricante: "Sítio Verde",
      },
      {
        id: 2,
        codigoBarras: "7891234560002",
        descricao: "Maçã Fuji (kg)",
        precoCusto: "4.20",
        precoVenda: "8.99",
        dataValidade: "2026-06-15",
        qtdEstoque: "80",
        fabricante: "Fruticultura Paraná",
      },
      {
        id: 3,
        codigoBarras: "7891234560003",
        descricao: "Manga Tommy (unid)",
        precoCusto: "2.00",
        precoVenda: "4.50",
        dataValidade: "2026-06-08",
        qtdEstoque: "60",
        fabricante: "Fazenda Sol Nascente",
      },
      {
        id: 4,
        codigoBarras: "7891234560004",
        descricao: "Laranja Pera (kg)",
        precoCusto: "1.80",
        precoVenda: "3.99",
        dataValidade: "2026-06-20",
        qtdEstoque: "200",
        fabricante: "Citrus Brasil",
      },
      {
        id: 5,
        codigoBarras: "7891234560005",
        descricao: "Alface Crespa (maço)",
        precoCusto: "0.90",
        precoVenda: "2.29",
        dataValidade: "2026-06-05",
        qtdEstoque: "120",
        fabricante: "Horta Orgânica SP",
      },
      {
        id: 6,
        codigoBarras: "7891234560006",
        descricao: "Tomate Salada (kg)",
        precoCusto: "3.50",
        precoVenda: "6.99",
        dataValidade: "2026-06-07",
        qtdEstoque: "90",
        fabricante: "Agro Terra Firme",
      },
      {
        id: 7,
        codigoBarras: "7891234560007",
        descricao: "Cenoura (kg)",
        precoCusto: "1.20",
        precoVenda: "2.99",
        dataValidade: "2026-06-18",
        qtdEstoque: "110",
        fabricante: "Cooperativa Verde",
      },
    ],
    nextId: 8,
  };
}

var listaClientes = globalThis.__greenup.clientes;
var listaFornecedores = globalThis.__greenup.fornecedores;
var listaProdutos = globalThis.__greenup.produtos;

if (!globalThis.__greenup.nextClienteId) {
  globalThis.__greenup.nextClienteId = listaClientes.length + 1;
  listaClientes.forEach((c, i) => { if (!c.id) c.id = i + 1; });
}
if (!globalThis.__greenup.nextFornecedorId) {
  globalThis.__greenup.nextFornecedorId = listaFornecedores.length + 1;
  listaFornecedores.forEach((f, i) => { if (!f.id) f.id = i + 1; });
}

function validarCNPJ(cnpj) {
  const c = cnpj.replace(/\D/g, '');
  if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
  const calc = (s, n) => {
    let t = 0, p = n;
    for (let i = 0; i < s.length; i++) { t += parseInt(s[i]) * p--; if (p < 2) p = 9; }
    const r = t % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return calc(c.slice(0,12), 5) === parseInt(c[12]) && calc(c.slice(0,13), 6) === parseInt(c[13]);
}

function validarIE(ie) {
  const d = ie.replace(/\D/g, '');
  return d.length >= 8 && d.length <= 14;
}

app.use(express.static(join(__dirname, "public")));

function navbar(req) {
  let html = `
    <div class="navbar-greenup">
        <div>
            <img src="/img/icon-greenup.png" alt="Logo GreenUp" class="navbar-logo">
            <a href="/" class="navbar-brand-text">GreenUp</a>
        </div>
        <div>
            <a href="/">Home</a>
            <a href="/cadastro">Cliente</a>
            <a href="/fornecedor">Fornecedor</a>
            <a href="/listaClientes">Lista Clientes</a>
            <a href="/listaFornecedores">Lista Fornecedores</a>
            <a href="/produtos">Produtos</a>
            <a href="/greenup.html" style="background:rgba(255,255,255,0.25);border:1px solid rgba(255,255,255,0.5);border-radius:20px;font-weight:700;padding:6px 16px !important;">🌿 Site</a>`;
  if (req.session.usuario) {
    html += `<span style="color:white;padding:6px 14px;font-size:0.9rem;">Olá, <strong>${req.session.usuario}</strong></span>`;
    html += `<a href="/logout">Logout</a>`;
  } else {
    html += `<a href="/login">Login</a>`;
  }
  html += `</div></div>`;
  return html;
}

const mascaraScript = `
<script>
function mascara(m, t) {
    var digits = t.value.replace(/\\D/g, '');
    var out = '';
    var d = 0;
    for (var i = 0; i < m.length; i++) {
        if (d >= digits.length) break;
        if (m[i] === '#') { out += digits[d++]; }
        else               { out += m[i]; }
    }
    if (t.value !== out) t.value = out;
}
</script>`;

const bootstrapCSS = `<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css" rel="stylesheet">`;
const bootstrapJS = `<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/js/bootstrap.bundle.min.js"></script>`;

const navbarCSS = `
<style>
    body { background: linear-gradient(135deg, #388E3C, #b3b2af); min-height: 100vh; }
    .navbar-greenup {
        background: linear-gradient(90deg, #388E3C, #2e7d32);
        padding: 10px 24px; display: flex; align-items: center; justify-content: space-between;
    }
    .navbar-greenup a {
        color: rgba(255,255,255,0.88); text-decoration: none;
        padding: 6px 14px; border-radius: 20px; font-size: 0.9rem;
    }
    .navbar-greenup a:hover { background: rgba(255,255,255,0.18); color: white; }
    .navbar-logo { height: 38px; width: auto; vertical-align: middle; margin-right: 8px; }
    .navbar-brand-text { color: white; font-weight: 700; font-size: 1.2rem; text-decoration: none; }
</style>`;

const formCSS = `
<style>
    .page-body { display: flex; justify-content: center; align-items: flex-start; padding: 36px 16px 60px; }
    .container-form { display: flex; flex-direction: column; align-items: center; width: 100%; }
    .logo { width: auto; height: 80px; margin-bottom: 16px; }
    .card-return {
        background-color: #f8f9fa; padding: 36px 40px;
        border-radius: 15px; width: 780px; box-shadow: 0 15px 35px rgba(0,0,0,0.3);
    }
    .card-return h2 { text-align: center; margin-bottom: 24px; font-weight: 600; color: #388E3C; }
    .section-title {
        font-size: 0.78rem; font-weight: 600; text-transform: uppercase;
        letter-spacing: 0.08em; color: #388E3C; margin: 20px 0 10px;
        padding-bottom: 6px; border-bottom: 1px solid #c8e6c9;
    }
    .form-control { border-radius: 25px; padding-left: 15px; font-size: 0.88rem; }
    .form-control:focus { border-color: rgb(46,125,50); box-shadow: 0 0 0 0.2rem rgba(56,142,60,0.25); }
    .form-label { font-size: 0.83rem; color: #555; margin-bottom: 4px; }
    .btn-submit {
        border: none; border-radius: 25px;
        background: linear-gradient(90deg, #388E3C, #cccccc);
        color: white; font-weight: 500; padding: 10px; width: 100%; margin-top: 8px;
    }
    .btn-submit:hover { opacity: 0.9; }
    .btn-voltar {
        border-radius: 25px; width: 100%; margin-top: 10px;
        border: 2px solid #388E3C; color: #388E3C; font-weight: 500; background: transparent;
    }
    .btn-voltar:hover { background: linear-gradient(90deg, #388E3C, #b3b2af); color: white; border: none; }
    .erro-msg { color: #c62828; font-size: 0.8rem; margin-top: 4px; margin-left: 14px; }
    .sucesso-msg { color: #2e7d32; font-size: 0.8rem; margin-top: 4px; margin-left: 14px; }
</style>`;

const smallCardCSS = `
<style>
    .body2 { min-height: 90vh; display: flex; justify-content: center; align-items: center; }
    .card-sm {
        background-color: #f8f9fa; padding: 40px; border-radius: 15px;
        width: 360px; box-shadow: 0 15px 35px rgba(0,0,0,0.3);
    }
    .card-sm h2 { text-align: center; margin-bottom: 30px; font-weight: 600; color: #388E3C; }
    .logo-lg { width: auto; height: 100px; margin-bottom: 20px; }
    .container-form { display: flex; flex-direction: column; align-items: center; }
    .form-control { border-radius: 25px; padding-left: 15px; }
    .form-control:focus { border-color: rgb(46,125,50); box-shadow: 0 0 0 0.2rem rgba(56,142,60,0.25); }
    .btn-submit {
        border: none; border-radius: 25px;
        background: linear-gradient(90deg, #388E3C, #cccccc);
        color: white; font-weight: 500; padding: 10px; width: 100%;
    }
    .btn-submit:hover { opacity: 0.9; }
    .btn-voltar {
        border-radius: 25px; width: 100%; margin-top: 10px;
        border: 2px solid #388E3C; color: #388E3C; font-weight: 500;
    }
    .btn-voltar:hover { background: linear-gradient(90deg, #388E3C, #b3b2af); color: white; border: none; }
    .erro-msg { color: #c62828; font-size: 0.82rem; margin-top: 6px; margin-left: 14px; }
</style>`;

app.get("/", (req, res) => {
  res.send(`
    <html lang="pt-br"><head>
        <meta charset="UTF-8"><title>GreenUp</title>
        ${bootstrapCSS}${navbarCSS}
        <style>
            .body2 { height:90vh; display:flex; justify-content:center; align-items:center; }
            .card-return {
                background:#f8f9fa; padding:40px; border-radius:15px;
                width:360px; box-shadow:0 15px 35px rgba(0,0,0,0.3); text-align:center;
            }
            .card-return h2 { margin-bottom:30px; font-weight:600; color:#388E3C; }
            .logo { height:100px; margin-bottom:20px; }
            .container-form { display:flex; flex-direction:column; align-items:center; }
            .btn-submit {
                border:none; border-radius:25px;
                background:linear-gradient(90deg,#388E3C,#cccccc);
                color:white; font-weight:500; padding:10px; width:100%;
                display:block; text-decoration:none; margin-bottom:10px;
            }
            .btn-submit:hover { opacity:0.9; color:white; }
        </style>
    </head><body>
    ${navbar(req)}
    <div class="body2"><div class="container-form">
        <img src="/img/icon-greenup.png" class="logo">
        <div class="card-return">
            <h2>Bem-vindo!</h2>
            <p style="color:#777;font-size:0.92rem;margin-bottom:20px;">Use o menu acima para navegar.</p>
            <a href="/cadastro" class="btn-submit">Cadastrar Cliente</a>
            <a href="/fornecedor" class="btn-submit">Cadastrar Fornecedor</a>
        </div>
    </div></div>
    ${bootstrapJS}</body></html>`);
});

function paginaCadastro(req, dados = {}, erros = {}) {
  const { nome = "", email = "" } = dados;
  return `
    <html lang="pt-br"><head>
        <meta charset="UTF-8"><title>Cadastro de Cliente</title>
        ${bootstrapCSS}${navbarCSS}${smallCardCSS}
    </head><body>
    ${navbar(req)}
    <div class="body2"><div class="container-form">
        <img src="/img/icon-greenup.png" class="logo-lg">
        <div class="card-sm">
            <h2>Cadastrar</h2>
            <form method="POST" action="/cadastro">
                <div class="mb-3">
                    <label class="form-label">Nome</label>
                    <input type="text" class="form-control" name="nome" placeholder="Username" maxlength="30" value="${nome}">
                    ${erros.nome ? `<div class="erro-msg">${erros.nome}</div>` : ""}
                </div>
                <div class="mb-3">
                    <label class="form-label">Email</label>
                    <input type="email" class="form-control" name="email" placeholder="Email" maxlength="50" value="${email}">
                    ${erros.email ? `<div class="erro-msg">${erros.email}</div>` : ""}
                </div>
                <div class="mb-3">
                    <label class="form-label">Senha</label>
                    <input type="password" class="form-control" name="senha" placeholder="Mínimo 6 caracteres" maxlength="30">
                    ${erros.senha ? `<div class="erro-msg">${erros.senha}</div>` : ""}
                </div>
                <div class="mb-3">
                    <label class="form-label">Confirme a senha</label>
                    <input type="password" class="form-control" name="confirmasenha" placeholder="Confirme a senha" maxlength="30">
                    ${erros.confirmasenha ? `<div class="erro-msg">${erros.confirmasenha}</div>` : ""}
                </div>
                <button type="submit" class="btn-submit">Cadastrar</button>
                <button type="button" class="btn btn-voltar" onclick="history.back()">Voltar</button>
            </form>
        </div>
    </div></div>
    ${bootstrapJS}</body></html>`;
}

app.get("/cadastro", (req, res) => res.send(paginaCadastro(req)));

app.post("/cadastro", (req, res) => {
  const { nome, email, senha, confirmasenha } = req.body;
  const regEm = /^(\w+[\-\.])*\w+@(\w+\.)+[A-Za-z]+$/;
  const erros = {};

  if (!nome) erros.nome = "Preencha o campo de nome";
  if (!email) erros.email = "Preencha o campo de email";
  else if (!regEm.test(email)) erros.email = "Insira um email válido";
  else if (listaClientes.some((c) => c.email === email))
    erros.email = "Email já cadastrado";
  if (!senha) erros.senha = "Preencha o campo de senha";
  else if (senha.length < 6) erros.senha = "A senha deve ter pelo menos 6 caracteres";
  if (senha && senha !== confirmasenha)
    erros.confirmasenha = "As senhas são diferentes";

  if (Object.keys(erros).length > 0)
    return res.send(paginaCadastro(req, { nome, email }, erros));

  const cred = signCred({ nome, email, senha });
  res.cookie("gup_cred", cred, {
    maxAge: 30 * 24 * 60 * 60 * 1000,
    httpOnly: true,
    sameSite: "lax",
  });
  listaClientes.push({ id: globalThis.__greenup.nextClienteId++, nome, email, senha });
  res.redirect("/listaClientes");
});

app.get("/listaClientes", (req, res) => {
  const tbRows =
    listaClientes.length === 0
      ? `<tr><td colspan="5" class="text-muted">Nenhum cliente cadastrado ainda.</td></tr>`
      : listaClientes
          .map(
            (c) =>
              `<tr>
                <td><input type="checkbox" name="ids" value="${c.id}" class="form-check-input cb-item"></td>
                <td>${c.nome}</td><td>${c.email}</td><td>${"•".repeat(Math.min(c.senha.length,8))}</td>
                <td><a href="/editarCliente/${c.id}" title="Editar" style="color:#388E3C;font-size:1.1rem;text-decoration:none;">✏️</a></td>
              </tr>`,
          )
          .join("");

  res.send(`
    <html lang="pt-br"><head>
        <meta charset="UTF-8"><title>Lista de Clientes</title>
        ${bootstrapCSS}${navbarCSS}
        <style>
            .card-return { width:820px; padding:40px; border-radius:20px; background:white; box-shadow:0 20px 40px rgba(0,0,0,0.3); margin:40px auto; }
            h2 { text-align:center; margin-bottom:30px; color:#388E3C; font-weight:bold; }
            .tabela-wrap { border-radius:14px; overflow:hidden; box-shadow:0 4px 18px rgba(56,142,60,0.13); margin-top:10px; }
            .tabela-wrap table { margin-bottom:0; }
            .tabela-wrap thead { background:linear-gradient(90deg,#2E7D32,#66BB6A); color:white; }
            .tabela-wrap thead th { font-weight:600; font-size:0.85rem; letter-spacing:.03em; padding:12px 10px; border:none; }
            .tabela-wrap tbody tr:nth-child(even) { background:#f1f8f1; }
            .tabela-wrap tbody tr:hover { background:#d0ecd0; }
            .tabela-wrap tbody td { padding:10px; vertical-align:middle; font-size:0.88rem; border-color:#e0f0e0; }
            .cb-item, #cbAll { width:20px; height:20px; border:2px solid #388E3C; border-radius:5px; cursor:pointer; accent-color:#388E3C; vertical-align:middle; }
            tr:has(.cb-item:checked) { background:#c8e6c9 !important; }
            .btn-excluir { border:none; border-radius:25px; background:linear-gradient(90deg,#c62828,#e53935); color:white; font-weight:600; padding:10px 28px; margin-top:14px; cursor:pointer; font-size:0.95rem; box-shadow:0 3px 10px rgba(198,40,40,0.3); }
            .btn-excluir:hover { background:linear-gradient(90deg,#b71c1c,#c62828); }
            .btn-return { margin-top:12px; border-radius:25px; background:linear-gradient(90deg,#388E3C,#b3b2af); color:white; font-weight:500; border:none; padding:10px 20px; width:100%; display:block; text-align:center; text-decoration:none; }
            #msg-delete { border-radius:10px; padding:8px 16px; margin-bottom:12px; font-size:0.92rem; display:none; }
            #msg-delete.show-warning { display:block; background:#fff3e0; border:1px solid #ffb300; color:#e65100; }
        </style>
    </head><body>
    ${navbar(req)}
    <div class="card-return">
        <h2>Clientes Cadastrados</h2>
        <div id="msg-delete"></div>
        <form method="POST" action="/deletarClientes" id="formDelete">
        <div class="tabela-wrap table-responsive mt-2">
            <table class="table table-hover text-center align-middle">
                <thead><tr>
                    <th><input type="checkbox" class="form-check-input" id="cbAll" onclick="toggleAll(this)" title="Selecionar todos"></th>
                    <th>Nome</th><th>Email</th><th>Senha</th><th>Ações</th>
                </tr></thead>
                <tbody>${tbRows}</tbody>
            </table>
        </div>
        <button type="button" class="btn-excluir" onclick="excluirSelecionados()">🗑 Excluir Selecionados</button>
        </form>
        <a href="/cadastro" class="btn-return">+ Novo Cliente</a>
    </div>
    <script>
        function toggleAll(cb) { document.querySelectorAll('.cb-item').forEach(c => c.checked = cb.checked); }
        function excluirSelecionados() {
            const sel = document.querySelectorAll('.cb-item:checked');
            const msg = document.getElementById('msg-delete');
            if (sel.length === 0) { msg.className='show-warning'; msg.textContent='⚠ Selecione ao menos um cliente para excluir.'; return; }
            msg.className=''; msg.style.display='none';
            document.getElementById('formDelete').submit();
        }
    </script>
    ${bootstrapJS}</body></html>`);
});

app.post("/deletarClientes", (req, res) => {
  const ids = [].concat(req.body.ids || []).map(Number);
  for (let i = listaClientes.length - 1; i >= 0; i--) {
    if (ids.includes(listaClientes[i].id)) listaClientes.splice(i, 1);
  }
  res.redirect("/listaClientes");
});

app.get("/editarCliente/:id", (req, res) => {
  if (!req.session.usuario) return res.redirect("/login");
  const id = Number(req.params.id);
  const c = listaClientes.find(x => x.id === id);
  if (!c) return res.redirect("/listaClientes");
  res.send(`
    <html lang="pt-br"><head>
        <meta charset="UTF-8"><title>Editar Cliente</title>
        ${bootstrapCSS}${navbarCSS}${smallCardCSS}
    </head><body>
    ${navbar(req)}
    <div class="body2"><div class="container-form">
        <img src="/img/icon-greenup.png" class="logo-lg">
        <div class="card-sm">
            <h2>Editar Cliente</h2>
            <form method="POST" action="/editarCliente/${c.id}">
                <div class="mb-3">
                    <label class="form-label">Nome</label>
                    <input type="text" class="form-control" name="nome" maxlength="30" value="${c.nome}" required>
                </div>
                <div class="mb-3">
                    <label class="form-label">Email</label>
                    <input type="email" class="form-control" name="email" maxlength="50" value="${c.email}" required>
                </div>
                <div class="mb-3">
                    <label class="form-label">Nova Senha <span style="font-size:0.75rem;color:#888;">(deixe em branco para manter)</span></label>
                    <input type="password" class="form-control" name="senha" placeholder="Mínimo 6 caracteres" maxlength="30">
                </div>
                <button type="submit" class="btn-submit">Salvar Alterações</button>
                <a href="/listaClientes" class="btn btn-voltar d-block text-center mt-2">Cancelar</a>
            </form>
        </div>
    </div></div>
    ${bootstrapJS}</body></html>`);
});

app.post("/editarCliente/:id", (req, res) => {
  if (!req.session.usuario) return res.redirect("/login");
  const id = Number(req.params.id);
  const c = listaClientes.find(x => x.id === id);
  if (!c) return res.redirect("/listaClientes");
  const { nome, email, senha } = req.body;
  if (nome) c.nome = nome;
  if (email) c.email = email;
  if (senha && senha.length >= 6) c.senha = senha;
  res.redirect("/listaClientes");
});

function paginaFornecedor(req, dados = {}, erros = {}) {
  const d = dados;
  const e = erros;
  const campo = (
    name,
    label,
    placeholder,
    maxlength,
    mask,
    colmd,
    value = "",
    tipo = "text",
    extra = "",
  ) => {
    const maskAttr = mask ? ` oninput="mascara('${mask}', this)"` : "";
    return `
        <div class="col-md-${colmd}">
            <label class="form-label">${label}</label>
            <input type="${tipo}" class="form-control" name="${name}" placeholder="${placeholder}" maxlength="${maxlength}" value="${value}"${maskAttr}${extra}>
            ${e[name] ? `<div class="erro-msg">${e[name]}</div>` : ""}
        </div>`;
  };

  const hoje = new Date().toISOString().split("T")[0];

  return `
    <html lang="pt-br"><head>
        <meta charset="UTF-8"><title>Cadastro de Fornecedor</title>
        ${bootstrapCSS}${navbarCSS}${formCSS}
        ${mascaraScript}
        <style>
            .cep-spinner { display:none; font-size:0.78rem; color:#388E3C; margin-top:4px; margin-left:14px; }
            .cep-ok { display:none; font-size:0.78rem; color:#2e7d32; margin-top:4px; margin-left:14px; }
            .cep-err { display:none; font-size:0.78rem; color:#c62828; margin-top:4px; margin-left:14px; }
        </style>
    </head><body>
    ${navbar(req)}
    <div class="page-body"><div class="container-form">
        <img src="/img/icon-greenup.png" class="logo">
        <div class="card-return">
            <h2>Cadastrar Fornecedor</h2>
            <form method="POST" action="/fornecedor">

                <div class="section-title">Identificação</div>
                <div class="row g-2">
                    ${campo("razaoSocial", "Razão Social", "Moraes & Irmãos Ltda", 60, "", 8, d.razaoSocial || "")}
                    ${campo("cnpj", "CNPJ", "00.000.000/0000-00", 18, "##.###.###/####-##", 4, d.cnpj || "")}
                    ${campo("nomeFantasia", "Nome Fantasia", "Loja do 1,99", 60, "", 6, d.nomeFantasia || "")}
                    ${campo("inscricaoEstadual", "Inscrição Estadual", "000.000.000.000", 20, "###.###.###.###", 6, d.inscricaoEstadual || "")}
                    <div class="col-md-4">
                        <label class="form-label">Data de Início do Contrato</label>
                        <input type="date" class="form-control" name="dataContrato" value="${d.dataContrato || ""}" max="${hoje}">
                        ${e.dataContrato ? `<div class="erro-msg">${e.dataContrato}</div>` : ""}
                    </div>
                </div>

                <div class="section-title">Localização</div>
                <div class="row g-2">
                    ${campo("endereco", "Endereço", "Rua das Flores, 123", 80, "", 12, d.endereco || "", "text", ' id="campo-endereco"')}
                    ${campo("cidade", "Cidade", "São Paulo", 50, "", 5, d.cidade || "", "text", ' id="campo-cidade"')}
                    ${campo("Bairro", "Bairro", "Centro", 50, "", 4, d.Bairro || "", "text", ' id="campo-bairro"')}
                    ${campo("uf", "UF", "SP", 2, "", 2, d.uf || "", "text", ' id="campo-uf"')}
                    <div class="col-md-1" style="min-width:120px">
                        <label class="form-label">CEP</label>
                        <input type="text" class="form-control" name="cep" id="campo-cep" placeholder="00000-000" maxlength="9" value="${d.cep || ""}" oninput="mascara('#####-###', this); buscarCep(this.value)">
                        <span class="cep-spinner" id="cep-spinner">🔍 Buscando...</span>
                        <span class="cep-ok" id="cep-ok">✅ CEP encontrado</span>
                        <span class="cep-err" id="cep-err">❌ CEP não encontrado</span>
                        ${e.cep ? `<div class="erro-msg">${e.cep}</div>` : ""}
                    </div>
                </div>

                <div class="section-title">Contato</div>
                <div class="row g-2">
                    ${campo("email", "E-mail", "contato@empresa.com", 50, "", 5, d.email || "", "email")}
                    <div class="col-md-4">
                        <label class="form-label">Telefone</label>
                        <input type="text" class="form-control" name="telefone" placeholder="(11) 99999-9999" maxlength="15" value="${d.telefone || ""}" oninput="mascara('(##)#####-####', this)">
                        ${e.telefone ? `<div class="erro-msg">${e.telefone}</div>` : ""}
                    </div>
                    ${campo("nomeContato", "Nome do Contato", "João Silva", 60, "", 3, d.nomeContato || "")}
                    ${campo("Site", "Site", "www.empresa.com.br", 80, "", 6, d.Site || "")}
                    <div class="col-md-6">
                        <label class="form-label">Categoria</label>
                        <select class="form-control" name="Categoria">
                            <option value="">Selecione...</option>
                            ${[
                              "Alimentos",
                              "Bebidas",
                              "Higiene",
                              "Limpeza",
                              "Outros",
                            ]
                              .map(
                                (op) =>
                                  `<option${d.Categoria === op ? " selected" : ""}>${op}</option>`,
                              )
                              .join("")}
                        </select>
                        ${e.Categoria ? `<div class="erro-msg">${e.Categoria}</div>` : ""}
                    </div>
                </div>

                <button type="submit" class="btn-submit">Cadastrar</button>
                <button type="button" class="btn btn-voltar" onclick="history.back()">Voltar</button>
            </form>
        </div>
    </div></div>
    <script>
    let cepTimer = null;
    function buscarCep(val) {
        const cep = val.replace(/\\D/g, '');
        clearTimeout(cepTimer);
        const spinner = document.getElementById('cep-spinner');
        const ok = document.getElementById('cep-ok');
        const err = document.getElementById('cep-err');
        spinner.style.display = ok.style.display = err.style.display = 'none';
        if (cep.length !== 8) return;
        spinner.style.display = 'block';
        cepTimer = setTimeout(async () => {
            try {
                const r = await fetch('https://viacep.com.br/ws/' + cep + '/json/');
                const data = await r.json();
                spinner.style.display = 'none';
                if (data.erro) { err.style.display = 'block'; return; }
                document.getElementById('campo-endereco').value = data.logradouro || '';
                document.getElementById('campo-cidade').value = data.localidade || '';
                document.getElementById('campo-bairro').value = data.bairro || '';
                document.getElementById('campo-uf').value = data.uf || '';
                ok.style.display = 'block';
            } catch(ex) {
                spinner.style.display = 'none';
                err.style.display = 'block';
            }
        }, 500);
    }
    </script>
    ${bootstrapJS}</body></html>`;
}

app.get("/fornecedor", (req, res) => res.send(paginaFornecedor(req)));

app.post("/fornecedor", (req, res) => {
  const d = req.body;
  const regEm = /^(\w+[\-\.])*\w+@(\w+\.)+[A-Za-z]+$/;
  const e = {};

  if (!d.razaoSocial) e.razaoSocial = "Preencha a razão social";
  if (!d.cnpj) e.cnpj = "Preencha o CNPJ";
  else if (!validarCNPJ(d.cnpj)) e.cnpj = "CNPJ inválido";
  if (!d.nomeFantasia) e.nomeFantasia = "Preencha o nome fantasia";
  if (!d.inscricaoEstadual)
    e.inscricaoEstadual = "Preencha a inscrição estadual";
  else if (!validarIE(d.inscricaoEstadual))
    e.inscricaoEstadual = "Inscrição estadual inválida";
  if (!d.dataContrato) e.dataContrato = "Preencha a data de início do contrato";
  else {
    const hoje = new Date(); hoje.setHours(0,0,0,0);
    const data = new Date(d.dataContrato + "T00:00:00");
    if (data > hoje) e.dataContrato = "A data de contrato não pode ser futura";
  }
  if (!d.endereco) e.endereco = "Preencha o endereço";
  if (!d.cidade) e.cidade = "Preencha a cidade";
  if (!d.Bairro) e.Bairro = "Preencha o bairro";
  if (!d.uf) e.uf = "Preencha o UF";
  else if (d.uf.length < 2) e.uf = "UF inválido";
  if (!d.cep) e.cep = "Preencha o CEP";
  else if (d.cep.replace(/\D/g,'').length < 8) e.cep = "CEP inválido";
  if (!d.email) e.email = "Preencha o email";
  else if (!regEm.test(d.email)) e.email = "Email inválido";
  else if (listaFornecedores.some((f) => f.email === d.email))
    e.email = "Email já cadastrado";
  if (!d.telefone) e.telefone = "Preencha o telefone";
  else if (d.telefone.length < 14) e.telefone = "Telefone inválido";
  if (!d.nomeContato) e.nomeContato = "Preencha o nome do contato";
  if (!d.Site) e.Site = "Preencha o site";
  if (!d.Categoria || d.Categoria === "")
    e.Categoria = "Selecione uma categoria";

  if (Object.keys(e).length > 0) return res.send(paginaFornecedor(req, d, e));

  listaFornecedores.push({
    id: globalThis.__greenup.nextFornecedorId++,
    cnpj: d.cnpj,
    razaoSocial: d.razaoSocial,
    nomeFantasia: d.nomeFantasia,
    endereco: d.endereco,
    cidade: d.cidade,
    bairro: d.Bairro,
    uf: d.uf,
    cep: d.cep,
    email: d.email,
    telefone: d.telefone,
    inscricaoEstadual: d.inscricaoEstadual,
    categoria: d.Categoria,
    site: d.Site,
    nomeContato: d.nomeContato,
    dataContrato: d.dataContrato,
  });
  res.redirect("/listaFornecedores");
});

app.get("/listaFornecedores", (req, res) => {
  const tbRows =
    listaFornecedores.length === 0
      ? `<tr><td colspan="12" class="text-muted">Nenhum fornecedor cadastrado ainda.</td></tr>`
      : listaFornecedores
          .map(
            (f) => `
            <tr>
                <td><input type="checkbox" name="ids" value="${f.id}" class="form-check-input cb-item"></td>
                <td>${f.cnpj}</td><td>${f.razaoSocial}</td><td>${f.nomeFantasia}</td>
                <td>${f.endereco}</td><td>${f.cidade}</td><td>${f.uf}</td>
                <td>${f.cep}</td><td>${f.email}</td><td>${f.telefone}</td>
                <td>${f.dataContrato || "-"}</td>
                <td><a href="/editarFornecedor/${f.id}" title="Editar" style="color:#388E3C;font-size:1.1rem;text-decoration:none;">✏️</a></td>
            </tr>`,
          )
          .join("");

  res.send(`
    <html lang="pt-br"><head>
        <meta charset="UTF-8"><title>Lista de Fornecedores</title>
        ${bootstrapCSS}${navbarCSS}
        <style>
            .card-return { padding:40px; border-radius:20px; background:white; box-shadow:0 20px 40px rgba(0,0,0,0.3); margin:40px auto; }
            h2 { text-align:center; margin-bottom:30px; color:#388E3C; font-weight:bold; }
            .tabela-wrap { border-radius:14px; overflow:hidden; box-shadow:0 4px 18px rgba(56,142,60,0.13); margin-top:10px; }
            .tabela-wrap table { margin-bottom:0; }
            .tabela-wrap thead { background:linear-gradient(90deg,#2E7D32,#66BB6A); color:white; }
            .tabela-wrap thead th { font-weight:600; font-size:0.85rem; letter-spacing:.03em; padding:12px 10px; border:none; }
            .tabela-wrap tbody tr:nth-child(even) { background:#f1f8f1; }
            .tabela-wrap tbody tr:hover { background:#d0ecd0; }
            .tabela-wrap tbody td { padding:10px; vertical-align:middle; font-size:0.88rem; border-color:#e0f0e0; }
            .cb-item, #cbAll { width:20px; height:20px; border:2px solid #388E3C; border-radius:5px; cursor:pointer; accent-color:#388E3C; vertical-align:middle; }
            tr:has(.cb-item:checked) { background:#c8e6c9 !important; }
            .btn-excluir { border:none; border-radius:25px; background:linear-gradient(90deg,#c62828,#e53935); color:white; font-weight:600; padding:10px 28px; margin-top:14px; cursor:pointer; font-size:0.95rem; box-shadow:0 3px 10px rgba(198,40,40,0.3); }
            .btn-excluir:hover { background:linear-gradient(90deg,#b71c1c,#c62828); }
            .btn-return { margin-top:12px; border-radius:25px; background:linear-gradient(90deg,#388E3C,#b3b2af); color:white; font-weight:500; border:none; padding:10px 20px; width:100%; display:block; text-align:center; text-decoration:none; }
            #msg-delete { border-radius:10px; padding:8px 16px; margin-bottom:12px; font-size:0.92rem; display:none; }
            #msg-delete.show-warning { display:block; background:#fff3e0; border:1px solid #ffb300; color:#e65100; }
        </style>
    </head><body>
    ${navbar(req)}
    <div class="container-fluid px-4">
    <div class="card-return">
        <h2>Fornecedores Cadastrados</h2>
        <div id="msg-delete"></div>
        <form method="POST" action="/deletarFornecedores" id="formDelete">
        <div class="tabela-wrap table-responsive mt-2">
            <table class="table table-hover text-center align-middle">
                <thead><tr>
                    <th><input type="checkbox" class="form-check-input" id="cbAll" onclick="toggleAll(this)" title="Selecionar todos"></th>
                    <th>CNPJ</th><th>Razão Social</th><th>Nome Fantasia</th>
                    <th>Endereço</th><th>Cidade</th><th>UF</th>
                    <th>CEP</th><th>Email</th><th>Telefone</th><th>Início Contrato</th><th>Ações</th>
                </tr></thead>
                <tbody>${tbRows}</tbody>
            </table>
        </div>
        <button type="button" class="btn-excluir" onclick="excluirSelecionados()">🗑 Excluir Selecionados</button>
        </form>
        <a href="/fornecedor" class="btn-return">+ Novo Fornecedor</a>
    </div></div>
    <script>
        function toggleAll(cb) { document.querySelectorAll('.cb-item').forEach(c => c.checked = cb.checked); }
        function excluirSelecionados() {
            const sel = document.querySelectorAll('.cb-item:checked');
            const msg = document.getElementById('msg-delete');
            if (sel.length === 0) { msg.className='show-warning'; msg.textContent='⚠ Selecione ao menos um fornecedor para excluir.'; return; }
            msg.className=''; msg.style.display='none';
            document.getElementById('formDelete').submit();
        }
    </script>
    ${bootstrapJS}</body></html>`);
});

app.post("/deletarFornecedores", (req, res) => {
  const ids = [].concat(req.body.ids || []).map(Number);
  for (let i = listaFornecedores.length - 1; i >= 0; i--) {
    if (ids.includes(listaFornecedores[i].id)) listaFornecedores.splice(i, 1);
  }
  res.redirect("/listaFornecedores");
});

app.get("/editarFornecedor/:id", (req, res) => {
  if (!req.session.usuario) return res.redirect("/login");
  const id = Number(req.params.id);
  const f = listaFornecedores.find(x => x.id === id);
  if (!f) return res.redirect("/listaFornecedores");
  const hoje = new Date().toISOString().split("T")[0];
  res.send(`
    <html lang="pt-br"><head>
        <meta charset="UTF-8"><title>Editar Fornecedor</title>
        ${bootstrapCSS}${navbarCSS}${formCSS}
        ${mascaraScript}
        <style>
            .cep-spinner { display:none; font-size:0.78rem; color:#388E3C; margin-top:4px; margin-left:14px; }
            .cep-ok { display:none; font-size:0.78rem; color:#2e7d32; margin-top:4px; margin-left:14px; }
            .cep-err { display:none; font-size:0.78rem; color:#c62828; margin-top:4px; margin-left:14px; }
        </style>
    </head><body>
    ${navbar(req)}
    <div class="page-body"><div class="container-form">
        <img src="/img/icon-greenup.png" class="logo">
        <div class="card-return">
            <h2>Editar Fornecedor</h2>
            <form method="POST" action="/editarFornecedor/${f.id}">
                <div class="section-title">Identificação</div>
                <div class="row g-2">
                    <div class="col-md-8"><label class="form-label">Razão Social</label>
                        <input type="text" class="form-control" name="razaoSocial" maxlength="60" value="${f.razaoSocial || ""}"></div>
                    <div class="col-md-4"><label class="form-label">CNPJ</label>
                        <input type="text" class="form-control" name="cnpj" maxlength="18" value="${f.cnpj || ""}" oninput="mascara('##.###.###/####-##', this)"></div>
                    <div class="col-md-6"><label class="form-label">Nome Fantasia</label>
                        <input type="text" class="form-control" name="nomeFantasia" maxlength="60" value="${f.nomeFantasia || ""}"></div>
                    <div class="col-md-6"><label class="form-label">Inscrição Estadual</label>
                        <input type="text" class="form-control" name="inscricaoEstadual" maxlength="20" value="${f.inscricaoEstadual || ""}" oninput="mascara('###.###.###.###', this)"></div>
                    <div class="col-md-4"><label class="form-label">Data de Início do Contrato</label>
                        <input type="date" class="form-control" name="dataContrato" value="${f.dataContrato || ""}" max="${hoje}"></div>
                </div>
                <div class="section-title">Localização</div>
                <div class="row g-2">
                    <div class="col-md-12"><label class="form-label">Endereço</label>
                        <input type="text" class="form-control" name="endereco" id="campo-endereco" maxlength="80" value="${f.endereco || ""}"></div>
                    <div class="col-md-5"><label class="form-label">Cidade</label>
                        <input type="text" class="form-control" name="cidade" id="campo-cidade" maxlength="50" value="${f.cidade || ""}"></div>
                    <div class="col-md-4"><label class="form-label">Bairro</label>
                        <input type="text" class="form-control" name="Bairro" id="campo-bairro" maxlength="50" value="${f.bairro || ""}"></div>
                    <div class="col-md-2"><label class="form-label">UF</label>
                        <input type="text" class="form-control" name="uf" id="campo-uf" maxlength="2" value="${f.uf || ""}"></div>
                    <div class="col-md-1" style="min-width:120px"><label class="form-label">CEP</label>
                        <input type="text" class="form-control" name="cep" id="campo-cep" placeholder="00000-000" maxlength="9" value="${f.cep || ""}" oninput="mascara('#####-###', this); buscarCep(this.value)">
                        <span class="cep-spinner" id="cep-spinner">🔍 Buscando...</span>
                        <span class="cep-ok" id="cep-ok">✅ CEP encontrado</span>
                        <span class="cep-err" id="cep-err">❌ CEP não encontrado</span></div>
                </div>
                <div class="section-title">Contato</div>
                <div class="row g-2">
                    <div class="col-md-5"><label class="form-label">E-mail</label>
                        <input type="email" class="form-control" name="email" maxlength="50" value="${f.email || ""}"></div>
                    <div class="col-md-4"><label class="form-label">Telefone</label>
                        <input type="text" class="form-control" name="telefone" maxlength="15" value="${f.telefone || ""}" oninput="mascara('(##)#####-####', this)"></div>
                    <div class="col-md-3"><label class="form-label">Nome do Contato</label>
                        <input type="text" class="form-control" name="nomeContato" maxlength="60" value="${f.nomeContato || ""}"></div>
                    <div class="col-md-6"><label class="form-label">Site</label>
                        <input type="text" class="form-control" name="Site" maxlength="80" value="${f.site || ""}"></div>
                    <div class="col-md-6"><label class="form-label">Categoria</label>
                        <select class="form-control" name="Categoria">
                            <option value="">Selecione...</option>
                            ${["Alimentos","Bebidas","Higiene","Limpeza","Outros"].map(op => `<option${f.categoria === op ? " selected" : ""}>${op}</option>`).join("")}
                        </select></div>
                </div>
                <button type="submit" class="btn-submit">Salvar Alterações</button>
                <a href="/listaFornecedores" class="btn btn-voltar d-block text-center mt-2">Cancelar</a>
            </form>
        </div>
    </div></div>
    <script>
    let cepTimer = null;
    function buscarCep(val) {
        const cep = val.replace(/\\D/g, '');
        clearTimeout(cepTimer);
        const spinner = document.getElementById('cep-spinner');
        const ok = document.getElementById('cep-ok');
        const err = document.getElementById('cep-err');
        spinner.style.display = ok.style.display = err.style.display = 'none';
        if (cep.length !== 8) return;
        spinner.style.display = 'block';
        cepTimer = setTimeout(async () => {
            try {
                const r = await fetch('https://viacep.com.br/ws/' + cep + '/json/');
                const data = await r.json();
                spinner.style.display = 'none';
                if (data.erro) { err.style.display = 'block'; return; }
                document.getElementById('campo-endereco').value = data.logradouro || '';
                document.getElementById('campo-cidade').value = data.localidade || '';
                document.getElementById('campo-bairro').value = data.bairro || '';
                document.getElementById('campo-uf').value = data.uf || '';
                ok.style.display = 'block';
            } catch(ex) { spinner.style.display = 'none'; err.style.display = 'block'; }
        }, 500);
    }
    </script>
    ${bootstrapJS}</body></html>`);
});

app.post("/editarFornecedor/:id", (req, res) => {
  if (!req.session.usuario) return res.redirect("/login");
  const id = Number(req.params.id);
  const f = listaFornecedores.find(x => x.id === id);
  if (!f) return res.redirect("/listaFornecedores");
  const d = req.body;
  if (d.razaoSocial) f.razaoSocial = d.razaoSocial;
  if (d.cnpj) f.cnpj = d.cnpj;
  if (d.nomeFantasia) f.nomeFantasia = d.nomeFantasia;
  if (d.inscricaoEstadual) f.inscricaoEstadual = d.inscricaoEstadual;
  if (d.dataContrato) f.dataContrato = d.dataContrato;
  if (d.endereco) f.endereco = d.endereco;
  if (d.cidade) f.cidade = d.cidade;
  if (d.Bairro) f.bairro = d.Bairro;
  if (d.uf) f.uf = d.uf;
  if (d.cep) f.cep = d.cep;
  if (d.email) f.email = d.email;
  if (d.telefone) f.telefone = d.telefone;
  if (d.nomeContato) f.nomeContato = d.nomeContato;
  if (d.Site) f.site = d.Site;
  if (d.Categoria) f.categoria = d.Categoria;
  res.redirect("/listaFornecedores");
});

function paginaLogin(req, erros = {}) {
  return `
    <html lang="pt-br"><head>
        <meta charset="UTF-8"><title>Login</title>
        ${bootstrapCSS}${navbarCSS}${smallCardCSS}
    </head><body>
    ${navbar(req)}
    <div class="body2"><div class="container-form">
        <img src="/img/icon-greenup.png" class="logo-lg">
        <div class="card-sm">
            <h2>Login</h2>
            <form method="POST" action="/login">
                <div class="mb-3">
                    <label class="form-label">Email</label>
                    <input type="text" class="form-control" name="usuario" placeholder="Email">
                    ${erros.usuario ? `<div class="erro-msg">${erros.usuario}</div>` : ""}
                </div>
                <div class="mb-3">
                    <label class="form-label">Senha</label>
                    <input type="password" class="form-control" name="senha" placeholder="Senha">
                    ${erros.senha ? `<div class="erro-msg">${erros.senha}</div>` : ""}
                </div>
                ${erros.geral ? `<div class="erro-msg" style="margin-bottom:10px">${erros.geral}</div>` : ""}
                <button type="submit" class="btn-submit">Entrar</button>
                <button type="button" class="btn btn-voltar" onclick="history.back()">Voltar</button>
            </form>
        </div>
    </div></div>
    ${bootstrapJS}</body></html>`;
}

app.get("/login", (req, res) => res.send(paginaLogin(req)));

app.post("/login", (req, res) => {
  const { usuario, senha } = req.body;
  const erros = {};
  const referer = req.get("Referer") || "";
  const veioDaSite = referer.includes("login.html");

  if (!usuario) erros.usuario = "Preencha o email";
  if (!senha) erros.senha = "Preencha a senha";

  if (Object.keys(erros).length > 0) {
    if (veioDaSite) return res.redirect("/login.html?erro=campos");
    return res.send(paginaLogin(req, erros));
  }

  let cliente = listaClientes.find(
    (c) => c.email === usuario && c.senha === senha,
  );

  if (!cliente) {
    const cred = verifyCred(req.cookies.gup_cred);
    if (cred && cred.email === usuario && cred.senha === senha) {
      if (!listaClientes.some((c) => c.email === cred.email)) {
        listaClientes.push(cred);
      }
      cliente = cred;
    }
  }

  if (!cliente) {
    if (veioDaSite) return res.redirect("/login.html?erro=credenciais");
    erros.geral = "Email ou senha incorretos";
    return res.send(paginaLogin(req, erros));
  }

  req.session.usuario = cliente.nome;
  res.cookie("ultimoAcesso", new Date().toLocaleString("pt-BR"), {
    maxAge: 1000 * 60 * 60 * 24 * 30,
  });

  if (veioDaSite) return res.redirect("/greenup.html");
  res.redirect("/");
});

app.get("/logout", (req, res) => {
  req.session.destroy();
  res.redirect("/");
});

function paginaProdutos(req, erros = {}) {
  const ultimoAcesso = req.cookies.ultimoAcesso || null;

  const tbRows =
    listaProdutos.length === 0
      ? `<tr><td colspan="9" class="text-muted">Nenhum produto cadastrado ainda.</td></tr>`
      : listaProdutos
          .map(
            (p) => `
            <tr>
                <td><input type="checkbox" name="ids" value="${p.id}" class="form-check-input cb-item"></td>
                <td>${p.codigoBarras}</td><td>${p.descricao}</td>
                <td>R$ ${parseFloat(p.precoCusto).toFixed(2)}</td>
                <td>R$ ${parseFloat(p.precoVenda).toFixed(2)}</td>
                <td>${p.dataValidade}</td><td>${p.qtdEstoque}</td><td>${p.fabricante}</td>
                <td><a href="/editarProduto/${p.id}" title="Editar" style="color:#388E3C;font-size:1.1rem;text-decoration:none;">✏️</a></td>
            </tr>`,
          )
          .join("");
  const tabelaProdutos = `
        <h4 style="margin-top:30px;color:#388E3C;">Produtos Cadastrados</h4>
        <div id="msg-delete"></div>
        <form method="POST" action="/deletarProdutos" id="formDelete">
        <div class="table-responsive tabela-produtos-wrap mt-2">
            <table class="table table-hover text-center align-middle">
                <thead><tr>
                    <th><input type="checkbox" class="form-check-input" id="cbAll" onclick="toggleAll(this)" title="Selecionar todos"></th>
                    <th>Cód. Barras</th><th>Descrição</th><th>Custo</th>
                    <th>Venda</th><th>Validade</th><th>Estoque</th><th>Fabricante</th><th>Ações</th>
                </tr></thead>
                <tbody>${tbRows}</tbody>
            </table>
        </div>
        <button type="button" class="btn-excluir" onclick="excluirSelecionados()">🗑 Excluir Selecionados</button>
        </form>`;

  return `
    <html lang="pt-br"><head>
        <meta charset="UTF-8"><title>Cadastro de Produtos</title>
        ${bootstrapCSS}${navbarCSS}
        <style>
            .card-return { width:850px; padding:40px; border-radius:20px; background:white; box-shadow:0 20px 40px rgba(0,0,0,0.3); margin:40px auto; }
            .card-return h2 { text-align:center; margin-bottom:20px; color:#388E3C; font-weight:bold; }
            .form-control { border-radius:25px; padding-left:15px; }
            .form-control:focus { border-color:rgb(46,125,50); box-shadow:0 0 0 0.2rem rgba(56,142,60,0.25); }
            .btn-submit { border:none; border-radius:25px; background:linear-gradient(90deg,#388E3C,#cccccc); color:white; font-weight:500; padding:10px; width:100%; margin-top:10px; }
            .ultimo-acesso { background:#e8f5e9; border:1px solid #a5d6a7; border-radius:10px; padding:10px 18px; margin-bottom:20px; color:#2e7d32; font-size:0.92rem; }
            .erro-msg { color:#c62828; font-size:0.8rem; margin-top:4px; margin-left:14px; }
            /* tabela de produtos */
            .tabela-produtos-wrap { border-radius:14px; overflow:hidden; box-shadow:0 4px 18px rgba(56,142,60,0.13); margin-top:10px; }
            .tabela-produtos-wrap table { margin-bottom:0; }
            .tabela-produtos-wrap thead { background:linear-gradient(90deg,#2E7D32,#66BB6A); color:white; }
            .tabela-produtos-wrap thead th { font-weight:600; font-size:0.85rem; letter-spacing:.03em; padding:12px 10px; border:none; }
            .tabela-produtos-wrap tbody tr { transition:background .15s; }
            .tabela-produtos-wrap tbody tr:nth-child(even) { background:#f1f8f1; }
            .tabela-produtos-wrap tbody tr:hover { background:#d0ecd0; }
            .tabela-produtos-wrap tbody td { padding:10px 10px; vertical-align:middle; font-size:0.88rem; border-color:#e0f0e0; }
            /* checkboxes */
            .cb-item, #cbAll {
                width: 20px; height: 20px;
                border: 2px solid #388E3C;
                border-radius: 5px;
                cursor: pointer;
                accent-color: #388E3C;
                vertical-align: middle;
            }
            .cb-item:checked, #cbAll:checked { background:#388E3C; border-color:#2E7D32; }
            tr:has(.cb-item:checked) { background:#c8e6c9 !important; }
            .btn-excluir { border:none; border-radius:25px; background:linear-gradient(90deg,#c62828,#e53935); color:white; font-weight:600; padding:10px 28px; margin-top:14px; cursor:pointer; font-size:0.95rem; box-shadow:0 3px 10px rgba(198,40,40,0.3); }
            .btn-excluir:hover { background:linear-gradient(90deg,#b71c1c,#c62828); box-shadow:0 5px 14px rgba(198,40,40,0.4); }
            #msg-delete { border-radius:10px; padding:8px 16px; margin-bottom:12px; font-size:0.92rem; display:none; }
            #msg-delete.show-warning { display:block; background:#fff3e0; border:1px solid #ffb300; color:#e65100; }
        </style>
    </head><body>
    ${navbar(req)}
    <div class="card-return">
        <h2>Cadastro de Produtos</h2>
        ${ultimoAcesso ? `<div class="ultimo-acesso">🕐 Último acesso: <strong>${ultimoAcesso}</strong></div>` : ""}
        <form method="POST" action="/produtos">
            <div class="row g-3">
                <div class="col-md-6">
                    <label class="form-label">Código de Barras</label>
                    <input type="text" class="form-control" name="codigoBarras" placeholder="Ex: 7891000315507">
                    ${erros.codigoBarras ? `<div class="erro-msg">${erros.codigoBarras}</div>` : ""}
                </div>
                <div class="col-md-6">
                    <label class="form-label">Descrição do Produto</label>
                    <input type="text" class="form-control" name="descricao" placeholder="Ex: Arroz Integral 1kg">
                    ${erros.descricao ? `<div class="erro-msg">${erros.descricao}</div>` : ""}
                </div>
                <div class="col-md-6">
                    <label class="form-label">Preço de Custo (R$)</label>
                    <input type="number" step="0.01" min="0" class="form-control" name="precoCusto" placeholder="0,00">
                    ${erros.precoCusto ? `<div class="erro-msg">${erros.precoCusto}</div>` : ""}
                </div>
                <div class="col-md-6">
                    <label class="form-label">Preço de Venda (R$)</label>
                    <input type="number" step="0.01" min="0" class="form-control" name="precoVenda" placeholder="0,00">
                    ${erros.precoVenda ? `<div class="erro-msg">${erros.precoVenda}</div>` : ""}
                </div>
                <div class="col-md-6">
                    <label class="form-label">Data de Validade</label>
                    <input type="date" class="form-control" name="dataValidade" id="inputDataValidade">
                    ${erros.dataValidade ? `<div class="erro-msg">${erros.dataValidade}</div>` : ""}
                </div>
                <div class="col-md-6">
                    <label class="form-label">Qtd em Estoque</label>
                    <input type="number" min="0" class="form-control" name="qtdEstoque" placeholder="0">
                    ${erros.qtdEstoque ? `<div class="erro-msg">${erros.qtdEstoque}</div>` : ""}
                </div>
                <div class="col-md-12">
                    <label class="form-label">Nome do Fabricante</label>
                    <input type="text" class="form-control" name="fabricante" placeholder="Ex: Camil Alimentos">
                    ${erros.fabricante ? `<div class="erro-msg">${erros.fabricante}</div>` : ""}
                </div>
            </div>
            <button type="submit" class="btn-submit">Cadastrar Produto</button>
        </form>
        ${tabelaProdutos}
    </div>
    <script>
        document.getElementById('inputDataValidade').min = new Date().toISOString().split('T')[0];
        function toggleAll(cb) {
            document.querySelectorAll('.cb-item').forEach(c => c.checked = cb.checked);
        }
        function excluirSelecionados() {
            const selecionados = document.querySelectorAll('.cb-item:checked');
            const msg = document.getElementById('msg-delete');
            if (selecionados.length === 0) {
                msg.className = 'show-warning';
                msg.textContent = '⚠ Selecione ao menos um produto para excluir.';
                return;
            }
            msg.className = '';
            msg.style.display = 'none';
            document.getElementById('formDelete').submit();
        }
    </script>
    ${bootstrapJS}</body></html>`;
}

app.get("/produtos", (req, res) => {
  if (!req.session.usuario) return res.redirect("/login");
  res.send(paginaProdutos(req));
});

app.post("/produtos", (req, res) => {
  if (!req.session.usuario) return res.redirect("/login");
  const {
    codigoBarras,
    descricao,
    precoCusto,
    precoVenda,
    dataValidade,
    qtdEstoque,
    fabricante,
  } = req.body;
  const erros = {};

  if (!codigoBarras) erros.codigoBarras = "Preencha o código de barras";
  if (!descricao) erros.descricao = "Preencha a descrição";
  if (!precoCusto) erros.precoCusto = "Preencha o preço de custo";
  if (!precoVenda) erros.precoVenda = "Preencha o preço de venda";
  if (!dataValidade) erros.dataValidade = "Preencha a data de validade";
  else {
    const hoje = new Date(); hoje.setHours(0,0,0,0);
    const dv = new Date(dataValidade + "T00:00:00");
    if (dv < hoje) erros.dataValidade = "A data de validade não pode ser anterior a hoje";
  }
  if (!qtdEstoque) erros.qtdEstoque = "Preencha a quantidade em estoque";
  if (!fabricante) erros.fabricante = "Preencha o fabricante";

  if (Object.keys(erros).length > 0)
    return res.send(paginaProdutos(req, erros));

  listaProdutos.push({
    id: globalThis.__greenup.nextId++,
    codigoBarras,
    descricao,
    precoCusto,
    precoVenda,
    dataValidade,
    qtdEstoque,
    fabricante,
  });
  res.redirect("/produtos");
});

app.post("/deletarProdutos", (req, res) => {
  if (!req.session.usuario) return res.redirect("/login");
  const ids = [].concat(req.body.ids || []).map(Number);
  for (let i = listaProdutos.length - 1; i >= 0; i--) {
    if (ids.includes(listaProdutos[i].id)) listaProdutos.splice(i, 1);
  }
  res.redirect("/produtos");
});

app.get("/editarProduto/:id", (req, res) => {
  if (!req.session.usuario) return res.redirect("/login");
  const id = Number(req.params.id);
  const p = listaProdutos.find(x => x.id === id);
  if (!p) return res.redirect("/produtos");
  res.send(`
    <html lang="pt-br"><head>
        <meta charset="UTF-8"><title>Editar Produto</title>
        ${bootstrapCSS}${navbarCSS}
        <style>
            .card-return { width:850px; padding:40px; border-radius:20px; background:white; box-shadow:0 20px 40px rgba(0,0,0,0.3); margin:40px auto; }
            .card-return h2 { text-align:center; margin-bottom:20px; color:#388E3C; font-weight:bold; }
            .form-control { border-radius:25px; padding-left:15px; }
            .form-control:focus { border-color:rgb(46,125,50); box-shadow:0 0 0 0.2rem rgba(56,142,60,0.25); }
            .btn-submit { border:none; border-radius:25px; background:linear-gradient(90deg,#388E3C,#cccccc); color:white; font-weight:500; padding:10px; width:100%; margin-top:10px; }
            .btn-voltar { border-radius:25px; width:100%; margin-top:10px; border:2px solid #388E3C; color:#388E3C; font-weight:500; background:transparent; display:block; text-align:center; padding:10px; text-decoration:none; }
            .btn-voltar:hover { background:linear-gradient(90deg,#388E3C,#b3b2af); color:white; border:none; }
        </style>
    </head><body>
    ${navbar(req)}
    <div class="container-fluid px-4">
    <div class="card-return">
        <h2>Editar Produto</h2>
        <form method="POST" action="/editarProduto/${p.id}">
            <div class="row g-3">
                <div class="col-md-6">
                    <label class="form-label">Código de Barras</label>
                    <input type="text" class="form-control" name="codigoBarras" value="${p.codigoBarras}">
                </div>
                <div class="col-md-6">
                    <label class="form-label">Descrição do Produto</label>
                    <input type="text" class="form-control" name="descricao" value="${p.descricao}">
                </div>
                <div class="col-md-6">
                    <label class="form-label">Preço de Custo (R$)</label>
                    <input type="number" step="0.01" min="0" class="form-control" name="precoCusto" value="${p.precoCusto}">
                </div>
                <div class="col-md-6">
                    <label class="form-label">Preço de Venda (R$)</label>
                    <input type="number" step="0.01" min="0" class="form-control" name="precoVenda" value="${p.precoVenda}">
                </div>
                <div class="col-md-6">
                    <label class="form-label">Data de Validade</label>
                    <input type="date" class="form-control" name="dataValidade" value="${p.dataValidade}">
                </div>
                <div class="col-md-6">
                    <label class="form-label">Qtd em Estoque</label>
                    <input type="number" min="0" class="form-control" name="qtdEstoque" value="${p.qtdEstoque}">
                </div>
                <div class="col-md-12">
                    <label class="form-label">Nome do Fabricante</label>
                    <input type="text" class="form-control" name="fabricante" value="${p.fabricante}">
                </div>
            </div>
            <button type="submit" class="btn-submit">Salvar Alterações</button>
            <a href="/produtos" class="btn-voltar">Cancelar</a>
        </form>
    </div></div>
    ${bootstrapJS}</body></html>`);
});

app.post("/editarProduto/:id", (req, res) => {
  if (!req.session.usuario) return res.redirect("/login");
  const id = Number(req.params.id);
  const p = listaProdutos.find(x => x.id === id);
  if (!p) return res.redirect("/produtos");
  const { codigoBarras, descricao, precoCusto, precoVenda, dataValidade, qtdEstoque, fabricante } = req.body;
  if (codigoBarras) p.codigoBarras = codigoBarras;
  if (descricao) p.descricao = descricao;
  if (precoCusto) p.precoCusto = precoCusto;
  if (precoVenda) p.precoVenda = precoVenda;
  if (dataValidade) p.dataValidade = dataValidade;
  if (qtdEstoque) p.qtdEstoque = qtdEstoque;
  if (fabricante) p.fabricante = fabricante;
  res.redirect("/produtos");
});

if (!process.env.VERCEL) {
    app.listen(porta, 5500); 
}
export default app;