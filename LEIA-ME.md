# Cartão de Ponto – Espetaria do Chef

App de ponto pelo celular: cada colaborador tem seu login e só consegue bater o ponto **no celular dele** e **dentro da espetaria** (Av. Luiz Galvão César, 549 – Planalto Verde – Ribeirão Preto). O RH vê todos os cartões e tira o fechamento do mês com horas extras, atrasos e faltas já calculados.

Tudo roda no plano **gratuito** do Firebase (login e banco de dados) e do Netlify (site).

---

## Passo a passo para colocar no ar (uns 20 minutos, de preferência num computador)

### 1. Criar o projeto no Firebase
1. Entre em **https://console.firebase.google.com** com uma conta Google da empresa.
2. Clique em **Criar um projeto** → nome `ponto-espeto` → pode desligar o Google Analytics → **Criar**.

### 2. Ligar o login por e-mail e senha
1. No menu da esquerda: **Criação → Authentication → Vamos começar**.
2. Na aba **Método de login**, clique em **E-mail/senha** → ative a primeira chave → **Salvar**.

### 3. Criar o banco de dados e colar as regras de segurança
1. Menu: **Criação → Firestore Database → Criar banco de dados**.
2. Local: **southamerica-east1 (São Paulo)** → **Iniciar no modo de produção** → **Criar**.
3. Abra a aba **Regras**, apague tudo o que estiver lá, cole o conteúdo do arquivo **`firestore.rules`** e clique em **Publicar**.

> As regras são o que garante que nenhum colaborador vê o cartão de outro, que o ponto só vale com a hora do servidor (não adianta mudar a hora do celular), no celular cadastrado e dentro do raio da espetaria.

### 4. Ligar o app ao seu projeto
1. Clique na engrenagem ⚙️ → **Configurações do projeto**.
2. Em **Seus apps**, clique no ícone **`</>`** (Web) → apelido `ponto` → **Registrar app** (não precisa marcar o Hosting).
3. Aparece um bloco `const firebaseConfig = { ... }`. Copie os valores e cole no arquivo **`config.js`**, no lugar de cada `COLE_AQUI`.

### 5. Publicar o site no Netlify
1. Entre em **https://app.netlify.com/drop** (crie uma conta grátis).
2. **Arraste a pasta inteira do app** para a área indicada. Em segundos ele te dá um endereço tipo `https://nome-aleatorio.netlify.app`.
3. Em **Site configuration → Change site name** dá para trocar para algo como `ponto-espetodochef.netlify.app`.
4. Volte no Firebase: **Authentication → Configurações → Domínios autorizados → Adicionar domínio** e cole o endereço do Netlify (sem `https://`).

> Para atualizar o app depois, é só arrastar a pasta de novo em **Deploys** no Netlify.
> Alternativas: GitHub Pages (suba os arquivos num repositório e ative Pages) ou Firebase Hosting (`firebase deploy`, o `firebase.json` já está pronto).

### 6. Primeiro acesso (RH)
1. Abra o endereço do site → toque em **Primeiro acesso do RH** → crie a conta do RH. Isso só funciona **uma vez**.
2. **Estando dentro da espetaria**, vá em **Configurações → Usar a localização deste celular → Salvar configurações**.
3. Vá em **Equipe** e cadastre cada colaborador: nome, usuário (ex.: `joao.silva`) ou e-mail, senha inicial, salário, horário de entrada e saída, minutos de janta e dias de folga.

### 7. Colaborador
1. Abre o link **no próprio celular**, entra com usuário e senha e **permite a localização**.
2. O **primeiro celular** em que ele entrar fica vinculado. Em outro aparelho, o app não deixa bater ponto.
3. Dica: no Chrome, menu ⋮ → **Adicionar à tela inicial**. No iPhone, botão compartilhar → **Adicionar à Tela de Início**. Vira um ícone igual a um app.
4. Trocou de celular? O RH toca em **Liberar novo celular** na aba Equipe.

---

## Como os cálculos funcionam

| Item | Regra |
|---|---|
| **Atraso** | Chegada depois do horário + janta mais longa que o intervalo combinado |
| **Hora extra** | Tempo trabalhado no dia acima da jornada (saída − entrada − janta). Paga com o % de acréscimo configurado (padrão 50%) |
| **Desconto de horas** | Se no dia trabalhou menos que a jornada. Atraso compensado ficando até mais tarde não é descontado |
| **Tolerância** | Variações de até 10 min no dia não contam (CLT, art. 58 §1º). Passou disso, conta tudo |
| **Falta** | Dia de trabalho (fora da folga) sem nenhuma marcação vira **falta automaticamente** depois do horário de saída |
| **Valor da hora** | Salário ÷ 220 (configurável) |
| **Desconto da falta** | 1/30 do salário por dia |
| **Folga trabalhada** | Todas as horas viram hora extra |
| **Turno que passa da meia-noite** | Conta no dia em que começou |

O RH pode **corrigir horários** e **abonar** um dia (atestado, feriado, folga combinada) tocando no dia dentro do cartão do colaborador. Correções aparecem marcadas como "ajustado".

O fechamento do mês pode ser **baixado em planilha** (abre no Excel) ou **impresso / salvo em PDF**.

---

## Pontos de atenção

- **Lei:** este app não é um registrador certificado pela Portaria 671 (REP-P). Para empresas com **mais de 20 funcionários** o controle de ponto é obrigatório e precisa seguir essa portaria. Mostre os relatórios ao contador antes de usar para pagamento.
- **Não calcula:** adicional noturno (22h às 5h), perda do DSR por falta e banco de horas. Os valores são uma base para o contador conferir.
- **GPS falso:** em celulares Android, apps de "localização falsa" podem enganar qualquer app de ponto. O RH vê o horário de cada marcação e pode conferir.
- **LGPD:** avise a equipe que o app guarda a localização **só no momento** em que o ponto é batido.
- **Senha esquecida:** quem foi cadastrado com e-mail usa "Esqueci a senha". Quem entra só com usuário: o RH desativa o cadastro antigo e cria um novo.
- **Limites do plano grátis:** 50 mil leituras e 20 mil gravações por dia. Uma equipe de restaurante usa bem menos que isso.
