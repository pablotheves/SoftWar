# SoftWAR! 🐛🐱‍💻

> *"Em SoftWAR você é o Bit, um Pet programador preso dentro de um editor de código. Elimine linhas de código com bugs para o programa compilar corretamente."*

**SoftWAR!** é um jogo 2D *space shooter* retrô em pixel art com estética de terminal de programação, desenvolvido em **HTML5 Canvas**, **JavaScript (Vanilla)** e **Web Audio API**.

---

## 🎮 Sobre o Jogo

O jogador controla o **Bit**, um pet programador de fone de ouvido que precisa defender o sistema contra ondas de bugs gerados por uma IA instável antes que o código entre em colapso ou o tempo de compilação acabe.

### Pilar de Gameplay
* **Ação e Precisão sob Pressão:** Identificar, mirar em 360° e eliminar ameaças (bugs) em meio ao fluxo contínuo do editor de código, evitando que os bugs atinjam a base e contaminem o sistema (penalidade progressiva de velocidade e perda de integridade).

---

## 🕹️ Controles

| Ação | Comando |
| :--- | :--- |
| **Mover o Bit** | `W`, `A`, `S`, `D` ou `Setas Direcionais` |
| **Mirar** | Cursor do `Mouse` (360°) |
| **Atirar (Laser/Debug)** | `Clique Esquerdo` do Mouse |
| **Pausar / Retomar** | `ESC` |
| **Confirmar / Avançar Telas** | `ENTER` |

---

## 🚀 Progressão (3 Fases)

Cada fase representa uma etapa do ciclo de desenvolvimento e introduz uma nova mecânica:

1. **Fase 1 — `1 - Hello World` (Tutorial):**
   * **Meta:** Eliminar **10 bugs** em 60 segundos.
   * **Características:** Bugs lentos (`100 px/s`, máximo de 3 simultâneos) para dominar a movimentação e a mira.
2. **Fase 2 — `2 - Loop Infinito` (Variação):**
   * **Meta:** Eliminar **20 bugs** em 60 segundos.
   * **Novidades:** Bugs mais rápidos (`180 px/s`, até 5 simultâneos) e surgimento de coletáveis: **Café** (`+50 pts`) e **Escudo de Firewall** (absorve 1 dano).
3. **Fase 3 — `3 - Deploy em Produção` (Desafio):**
   * **Meta:** Eliminar **30 bugs** em 60 segundos.
   * **Novidades:** Bugs descem em **zigue-zague** (`240 px/s`, até 7 simultâneos) e surgem **Zonas de Lag** no editor que reduzem a velocidade do Bit pela metade (`150 px/s`).

---

## 🎨 Identidade Visual (Paleta Terminal)

| Cor | Aplicação no Jogo | Hex |
| :--- | :--- | :--- |
| **Preto-carvão** | Fundo do editor de código e telas de UI | `#0D1117` |
| **Verde-terminal** | Bit, Escudo de Firewall e `BUILD OK` | `#39FF88` |
| **Âmbar** | Projéteis de debug, pontos, combo e Café | `#FFB000` |
| **Vermelho-bug** | Bugs, zonas de lag, dano e `BUILD FALHOU` | `#FF4D6D` |
| **Branco-gelo** | Textos da HUD, cronômetro e código de fundo | `#E6EDF3` |

---

## 🗂️ Arquitetura do Projeto

O código foi estruturado de forma modular para permitir o desenvolvimento paralelo em dupla sem conflitos de merge:

```text
SoftWAR/
├── index.html          # Estrutura da página e carregamento dos scripts
├── style.css           # Estilização do layout e paleta terminal
├── README.md           # Documentação do projeto
├── supabase-setup.sql  # Tabela e regras do ranking online (Supabase)
├── assets/             # Sprites em pixel art e recursos gráficos
└── js/
    ├── config.js       # Parâmetros centralizados (velocidades, metas, cores)
    ├── input.js        # Captura de teclado e escala proporcional do mouse
    ├── online-config.js # URL e chave anon do Supabase (placeholders)
    ├── online.js       # Envio e busca do ranking online (fetch, timeout de 4 s)
    ├── core.js         # Game Loop (deltaTime), física, colisões, fases e ranking
    └── renderer.js     # Renderização no Canvas, HUD, telas e efeitos visuais
```

---

## ▶️ Como Executar Localmente

Por utilizar apenas tecnologias nativas da Web (sem dependências externas ou *build steps*), basta abrir o projeto no navegador:

1. Clone este repositório:
   ```bash
   git clone https://github.com/pablotheves/softwar.git
   ```
2. Acesse a pasta do projeto:
   ```bash
   cd softwar
   ```
3. Abra o arquivo `index.html` diretamente no seu navegador (ou utilize a extensão **Live Server** no VS Code).

---

## 🌐 Ranking online

O jogo sempre salva o placar **localmente** (`localStorage`). Opcionalmente, ele também envia o placar para um ranking online gratuito no [Supabase](https://supabase.com). Enquanto as chaves não forem preenchidas, ou se não houver internet, a tela Ranking mostra **"RANKING ONLINE INDISPONÍVEL"** e usa o ranking local. O jogo nunca trava esperando a rede: cada chamada desiste após 4 segundos.

### Passo a passo

1. **Crie o projeto:** entre em [supabase.com](https://supabase.com), faça login e clique em **New project** (o plano *Free* basta). Escolha um nome, uma senha para o banco e a região mais próxima. Espere o projeto ficar pronto.
2. **Rode o SQL:** no menu lateral, abra **SQL Editor** → **New query**, cole todo o conteúdo do arquivo [`supabase-setup.sql`](supabase-setup.sql) e clique em **Run**. Isso cria a tabela `scores`, as regras de validação e as permissões.
3. **Copie a URL e a chave:** vá em **Project Settings** → **API** (ou **API Keys**) e copie:
   * a **Project URL** (algo como `https://abcdefgh.supabase.co`);
   * a chave **anon** / **publishable** (pública).
4. **Cole no jogo:** abra [`js/online-config.js`](js/online-config.js) e troque os placeholders:
   ```js
   const SUPABASE_URL = "https://abcdefgh.supabase.co";
   const SUPABASE_ANON_KEY = "cole-a-chave-anon-aqui";
   ```
5. **Teste:** abra o jogo, escolha seu nick no menu (botão **NICK**) e termine uma partida; o placar é salvo sozinho. A tela de fim deve mostrar "placar enviado ao ranking online", e a tela **Ranking** do menu, o TOP 10 online com a sua linha destacada. Os placares também aparecem no **Table Editor** do Supabase, tabela `scores`.

> ⚠️ **Nunca** use a chave `service_role` (ou `secret`). Ela ignora todas as regras do banco e daria a qualquer jogador o poder de apagar o ranking. O jogo recusa essa chave se ela for colada por engano. A chave *anon* foi feita para ficar pública.

### O que as regras garantem (e o que não garantem)

* RLS ligado: com a chave pública só é possível **inserir** e **ler** placares. Não existe permissão para alterar nem apagar.
* Nome com 1 a 12 caracteres (`A-Z`, `0-9`, espaço, `_` e `-`), e pontuação entre **0 e 5.000**. O máximo possível no jogo é 2.300; a conta está comentada no SQL. Se mudar metas, pontos ou tempo no `config.js`, ajuste o limite.
* **Isso não impede trapaça total.** A chave é pública, então qualquer pessoa pode enviar um placar falso dentro do limite sem jogar. As regras barram valores absurdos, mas validar partidas de verdade exigiria um servidor próprio, o que está fora do escopo deste jogo. Placares falsos podem ser apagados manualmente no Table Editor.
* Jogadores com o mesmo apelido aparecem em linhas separadas: cada envio é uma linha nova no banco.

---

## 👥 Divisão de Desenvolvimento (Sprints MVP)

* **Core & Mecânicas:** Loop principal com `deltaTime`, movimentação normalizada, disparo em 360°, colisões justas (hitbox 80%), máquina de estados das 3 fases e persistência de Ranking Top 10 via `localStorage`.
* **Estética, UI & Áudio:** Identidade visual retrô no `<canvas>`, sprites em pixel art, HUD minimalista, telas de fluxo (`BUILD OK` / `BUILD FALHOU` / `DEPLOY CONCLUÍDO`) e efeitos sonoros sintetizados via Web Audio API.
