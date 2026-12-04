// --- CONFIGURAÇÃO DO RANKING ONLINE (Supabase) ---
// Preencha com os dados do SEU projeto (veja "Ranking online" no README.md).
//
// A chave anon (ou "publishable") é PÚBLICA por desenho: ela fica visível para
// qualquer jogador que abrir o código do jogo. Quem protege o banco são as regras
// do supabase-setup.sql (RLS + CHECKs), não o segredo da chave.
//
// NUNCA coloque aqui a chave "service_role" (ou "secret"): ela ignora todas as regras.
// Enquanto os valores abaixo forem placeholders, o jogo usa só o ranking local.

const SUPABASE_URL = "https://oalunkycrkorjuudwlwv.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Vg4l03sGD4kMUTnet5bi6w_s2A2tilp"; // publishable (pública)
