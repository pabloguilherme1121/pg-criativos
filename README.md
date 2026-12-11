# PG Criativos • Estúdio

Vitrine em https://pg-criativos.vercel.app e painel em /studio.html. Fonte de produção na main de pabloguilherme1121/pg-criativos. A versão histórica no PG-portfolio é independente.

## Separação dos dados

- public/galeria é público, inclusive no histórico Git. Use só obras autorizadas. node build.cjs atualiza o catálogo e empacota o SDK.
- Meu acervo continua local em IndexedDB, sem migração automática. Não é backup.
- O Estúdio usa um segredo aleatório de 256 bits por aba. Autorize somente o hash gerado no navegador em uso com Autorizar-Estudio.cmd no Nitro. O pareamento vale até duas horas, com encerramento na interface após 15 minutos sem atividade. A credencial principal fica protegida pelo Windows. A API compara o hash com PG_ADMIN_SHA256 em produção. Troque a chave e faça novo deploy se houver suspeita de exposição. Nunca registre chaves, dados privados ou links de cliente no Git.
- O armazenamento requer Vercel Blob privado exclusivo e BLOB_READ_WRITE_TOKEN no servidor. Upload direto com autorização restrita por caminho, tipo, tamanho e prazo. Limites da aplicação de 100 MB por arquivo e 500 MB agregados, incluindo reservas de envio. O catálogo usa ETag para evitar sobreposição de edições. Em conflito, recarregue antes de repetir. Envios incompletos podem ser concluídos ou cancelados. Não descarte originais.
- Um link é uma credencial por coleção. Qualquer pessoa que o receba poderá abrir as peças aprovadas. O segredo fica no fragmento e é retirado do endereço ao entrar. Guarde o link fornecido pelo painel para reabrir. Revogar bloqueia novas consultas, sem apagar o que já foi baixado.
- Os dados exportados para a Central são apenas contagens. Nenhum agente tem permissão de aprovar ou enviar peças.

## Testes

Node 24+, npm ci, npm test, npm run build. Com Playwright e Chromium disponíveis, node qa.cjs testa a vitrine. smoke.cjs é um ensaio de integração explícito com PG_KEY em ambiente local e dados sintéticos temporários. Nunca executar o ensaio automaticamente em builds. A operação normal não exige variáveis sensíveis no GitHub.
