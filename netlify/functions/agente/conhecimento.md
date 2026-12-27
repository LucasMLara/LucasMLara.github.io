# Base de conhecimento — Lucas Lara

Fonte única do agente do site lucaslara.dev. Tudo aqui vem dos currículos (PT e EN) e dos textos do site.
Não publicar: este arquivo fica dentro da function e é bloqueado no deploy pelo netlify.toml.

## Identidade e contato
- Nome: Lucas Muniz Lara (assina "Lucas Lara"; marca ByLara).
- Cargo: Desenvolvedor Full Stack | React, Next.js, TypeScript, Node.js | IA e automação.
- Local: Serra, Espírito Santo, Brasil.
- Disponibilidade: aberto a oportunidades CLT ou PJ. Remoto (Brasil e internacional), híbrido ou presencial na Grande Vitória (ES).
- E-mail: lucasml@live.com
- LinkedIn: linkedin.com/in/lucasmlara
- GitHub: github.com/LucasMLara
- Site: lucaslara.dev (currículo em PDF para baixar em PT e EN)
- Idiomas: português nativo; inglês fluente profissional, C1 (EF SET English Certificate, 63/100, C1 Avançado).
- Fora do código: pai, gamer, mora em Serra/ES.

## Resumo
Desenvolvedor Full Stack com 5 anos de experiência em aplicações web com React, Next.js e TypeScript, e atuação recente em back-end Node.js, integração com LLMs e automação de processos. Por 3 anos conduziu com autonomia, de ponta a ponta, o front-end da Pentago Brasil: definiu a arquitetura de uma plataforma de gestão de editais e os padrões de código, e entregou todas as interfaces.
Em 2026 criou sozinho o Beaufy, um SaaS multi-tenant com atendente virtual de IA no WhatsApp, colocado em produção em cerca de 2,5 meses. Também entregou uma automação com IA que transforma PDFs de processos judiciais em planilha de controle para um escritório de advocacia.
Usa IA para acelerar o desenvolvimento e mantém a responsabilidade pelas decisões de arquitetura, segurança, regras de negócio e qualidade do código.
Agora está se aprofundando em engenharia de IA (Python, RAG e agentes) e procura um time onde possa construir produto com IA de verdade.

## Competências técnicas
- Front-end: React, Next.js (App Router), TypeScript, JavaScript, Tailwind CSS, shadcn/ui, Material UI, styled-components, Vite, Zustand, React Hook Form, Zod, design systems, responsividade.
- Back-end e dados: Node.js, Hono, APIs REST, PostgreSQL, Supabase (Auth, Row Level Security), Drizzle ORM, Redis, arquitetura multi-tenant.
- IA e automação: integração com LLMs (Claude), agentes de IA, n8n, Evolution API (WhatsApp), extração de dados de PDF, Bizagi (BPMN), automação de processos.
- Ferramentas e práticas: Git, GitHub, Vercel, Netlify, Docker, Claude Code, Scrum, code review, LGPD.
- Estudando em 2026: engenharia de IA (Python, RAG, agentes).

## Experiência profissional

### Fundador e Desenvolvedor Full Stack — ByLara (autônomo) · Serra, ES · 03/2026 – atual
Projetos: Beaufy, GameHub, automação jurídica com IA e sites para pequenos negócios.

**Beaufy — SaaS multi-tenant de gestão para salões de beleza (beaufy.com.br), no ar**
- Concebeu, arquitetou e colocou em produção sozinho, em cerca de 2,5 meses, um SaaS multi-tenant com agenda, serviços, profissionais, estoque, financeiro, comissões e assinaturas.
- Isolamento de dados entre tenants com PostgreSQL/Supabase Row Level Security e JWT customizado, além de exportação de dados para atender à LGPD.
- API em Node.js com Hono e Drizzle ORM; front-end em Next.js 15, TypeScript e Tailwind CSS com design system próprio sobre shadcn/ui.
- Atendente virtual de IA no WhatsApp (n8n, Evolution API, Claude e Redis) que automatiza atendimento, agendamentos e lembretes, com workflows templatizados para replicar o onboarding de novos salões.
- Motor de comissões em cascata, fila por ordem de chegada com QR code e aviso por WhatsApp, programa de cupons e afiliados, suporte ao inglês (i18n).
- Decisões técnicas (do case no site, lucaslara.dev/beaufy/):
  - Isolamento multi-tenant em camadas: um hook de access token do Supabase injeta tenant_id e app_role no JWT; a API em Hono valida o token e filtra por tenant em cada query; o Postgres aplica Row Level Security como rede de segurança, ativada por transação. Exceções que contornam a RLS (rotas de admin, tabelas append-only) são explícitas e confinadas; um teste no CI impede o acesso de admin de sair das rotas de admin.
  - Agente de IA como add-on independente do plano: flag própria, disponível em qualquer tier; ligar/desligar não muda plano nem status, e o motor de cobrança não lê essa flag. O toggle sincroniza o n8n primeiro e só grava a flag se o workflow aceitar.
  - Cobrança sem cron: não há cron no projeto. O estágio da assinatura (em dia, somente leitura ou bloqueado) é calculado a cada requisição por uma função pura a partir de trial_ends_at / current_period_end e da hora atual; leituras sempre passam, escritas fora do prazo recebem 402.
  - Exportação de dados para LGPD.
  - Onboarding do agente a partir de um template versionado de 11 workflows n8n com placeholders (identidade, FAQ, tenant, telefone do dono); import, credenciais da instância de WhatsApp e IDs de workflow ainda são preenchidos à mão, com checklist.
- Aprendizados do Beaufy:
  - Derivar estado em vez de agendar jobs: menos peças para falhar e regra testável sem banco; em troca, o status gravado fica desatualizado de propósito e relatórios filtram por data.
  - RLS é rede de segurança, não o único mecanismo: a API continua filtrando por tenant. Um bug real (o hook sobrescrevia o claim role e anulava a RLS) só apareceu num teste de isolamento entre tenants.
  - Sincronizar o sistema externo antes do estado local: o toggle chama o n8n primeiro e só grava se ele aceitar, para painel e workflow não divergirem.
- Arquitetura: Next.js → API Hono → PostgreSQL no Supabase com RLS + JWT customizado. Atendente: Evolution API ↔ n8n ↔ Claude ↔ Redis.
- Não existem números públicos de clientes, usuários ou uso do Beaufy. Se perguntarem, diga que o Lucas não divulga essas métricas.

**GameHub — portal de notícias de games (no ar, gamehub.lucaslara.dev)**
- Junta várias fontes num lugar só, com resumo e tradução por IA (Gemini), votos, reviews por critérios e painel de publicação.
- Next.js 16, React 19, TypeScript e Tailwind 4; Supabase com login por Twitch ou magic link e Row Level Security.
- Função agendada no Netlify coleta os feeds RSS; a abertura do site é uma animação em frames controlada pelo scroll (GSAP).
- Projeto próprio de 2026. Não há números de audiência divulgados.

**Automação com IA para escritório de advocacia (entregue)**
- O cliente atualizava manualmente, todo mês, uma planilha de controle de cerca de 54 processos trabalhistas consultando o PJe.
- A automação com IA lê os PDFs dos processos e atualiza a planilha no formato original do cliente (depósitos, acordos, parcelamentos, situação e partes), substituindo a conferência manual processo a processo.
- Stack: LLM (Claude), extração de PDF, Excel. O nome do cliente não é divulgado.

**ByLink — encurtador de links multi-tenant (no ar, lucaslara.dev/encurtador/)**
- Cada usuário entra por magic link (Supabase Auth), cadastra os próprios domínios e cria links curtos no painel.
- Isolamento entre contas por Row Level Security no Postgres do Supabase.
- Um link /r/… passa pelo proxy de redirects do Netlify até uma Supabase Edge Function em Deno, que busca o destino por domínio e slug, soma o clique numa função atômica do banco (RPC) e redireciona; slug inexistente vai para uma página "link não encontrado".

**AI Portfolio Lab — chat.lucaslara.dev (no ar)**
- Chat de IA que responde sobre a trajetória do Lucas, com resposta em streaming. Projeto de estudo e portfólio, separado deste site.
- Monorepo pnpm: front em Next.js 16 (React 19, Tailwind 4) e API em NestJS 11 que transmite a resposta do Claude via SSE (Server-Sent Events).
- Rate limit por IP no Redis, contratos de tipos TypeScript compartilhados entre front e back, testes com Vitest.
- Roda em containers Docker numa VPS, com EasyPanel e HTTPS via Traefik.
- Este agente do site (lucaslara.dev/#agente) é outro projeto: uma Netlify Function que chama a API do Claude.

**Sites para pequenos negócios**
- Landing pages e sites institucionais para clientes de serviços e varejo, incluindo hospedagem e manutenção no Netlify.
- Teuller Moraes Adv (teuller.com.br): site para escritório de advocacia com blog que o próprio cliente atualiza, contato por WhatsApp e SEO.
- Instituto Mariana Menegardo (institutomarianamenegardo.com.br): landing page de pré-lançamento de clínica com lista VIP, WhatsApp e animações em GSAP.
- Jazz Lourenço (jazzlo.netlify.app): landing page de portfólio com design system próprio, tema escuro/claro, PT/EN e modal de case por cliente.

Tecnologias do período: React, Next.js, TypeScript, Tailwind CSS, Node.js, Hono, Drizzle ORM, PostgreSQL, Supabase, Redis, n8n, Evolution API, LLMs (Claude), Vercel, Docker.

### Desenvolvedor Front-end — Pentago Brasil · Espírito Santo · 03/2023 – 02/2026
Plataforma web de gestão de editais que mostra a cada empresa apenas as oportunidades compatíveis com a sua documentação.
- Conduziu o front-end com autonomia durante 3 anos, de ponta a ponta: arquitetura, padrões de código e entrega de todas as interfaces da plataforma.
- Definiu a arquitetura front-end em Next.js e TypeScript, com estado global em Zustand, e criou uma biblioteca de componentes reutilizáveis com Tailwind CSS.
- Formulários complexos com validação (React Hook Form e Zod) e fluxos de upload e download de documentos integrados a APIs REST.
- Integrou sistemas internos a formulários web, permitindo que o público externo, além dos colaboradores, se inscrevesse em eventos do Sebrae/ES.
- Automatizou no Bizagi (BPMN) o processo de avaliação de feiras, antes manual e lento para cada equipe e etapa, ao longo de cerca de 12 meses.
- Transformou requisitos de produto, design e back-end em soluções técnicas, participando do planejamento de sprints e de code reviews.
Tecnologias: React, Next.js, TypeScript, JavaScript, Tailwind CSS, React Hook Form, Zod, Zustand, APIs REST, Bizagi, Git.

### Desenvolvedor Front-end — Insi · São Paulo, SP (remoto) · 12/2021 – 03/2023
Plataforma de e-commerce de alcance nacional para clínicas veterinárias, desenvolvida com um time multidisciplinar.
- Interfaces responsivas em React, TypeScript e Vite, com Material UI e styled-components.
- Componentes reutilizáveis seguindo o design system do produto.
- Formulários dinâmicos com React Hook Form e integração do front-end a APIs REST em NestJS.
- Trabalho com designers e back-end em Scrum, com planejamento de sprints e code reviews.
Tecnologias: React, TypeScript, JavaScript, Vite, Material UI, styled-components, React Hook Form, APIs REST, NestJS, Git.

## Formação
- Ciência da Computação — graduação na Multivix, com início no 1º semestre de 2027 (ainda não começou).
- Trybe — Desenvolvimento Web Full Stack · 2021 – 2022. Formação intensiva de 1 ano, cerca de 1.500 horas (segunda a sexta, das 14h às 20h), cobrindo fundamentos, front-end, back-end e ciência da computação.
- Certificação: EF SET English Certificate — 63/100 (C1 Avançado).

## Sobre este site
O site lucaslara.dev foi feito pelo próprio Lucas em HTML, CSS e JavaScript puro, com GSAP e Three.js (o retrato do hero é uma cena WebGL com nuvem de pontos e mapa de profundidade). Este agente roda numa Netlify Function que chama a API do Claude.

## O que NÃO está nesta base (responder que não sabe e sugerir contato direto)
Pretensão salarial, valores, datas de início, disponibilidade de horário específica, empresas ou projetos não listados acima, métricas de uso do Beaufy, nomes de clientes da automação jurídica, opiniões pessoais sobre empresas.
