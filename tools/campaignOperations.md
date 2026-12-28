# Campanhas OJO

Antes de publicar, gere o link com serviço, plataforma, mercado, iniciativa, formato, criativo e idioma. Use minúsculas sem acentos e sem dados pessoais. Mantenha a campanha estável ao substituir um criativo. Se o gerenciador tiver campo próprio de parâmetros, use ali somente a parte depois de "?" e remova essa parte do destino.

```sh
node tools/campaignLinks.mjs cgi instagram sp piloto 48h nespresso_3d en
node tools/campaignLinks.mjs cgi google sp piloto search animacao_3d pt
```

| Serviço | Caminho EN | Caminho PT |
|---|---|---|
| cgi | /cgi | /pt/cgi |
| digital | /digital-products | /pt/digital-products |
| experiential | /experiential | /pt/experiential |
| branding | /branding | /pt/branding |

## Relatório comercial

O relatório agrupa oportunidades pela data de criação do lead. O serviço é o do formulário enviado. Para comparar com GA4 use a campanha, origem e mídia da sessão. Filtre a origem teste e a mídia qa no Analytics. Conversões de teste podem entrar nas contagens gerais. Preserve os contatos sem atribuição separadamente.

```sql
select lead_day, service, utm_source, utm_medium, utm_campaign, utm_content,
       leads, opportunities, proposals_presented, converted_deals
from public.website_campaign_funnel
where not is_test
order by lead_day desc, service;
```

Propostas usam a data registrada de apresentação. Conversões usam o vínculo do negócio com um cliente. O valor estimado da oportunidade não representa receita. Calcule CPL somente com gasto efetivo e leads comerciais da mesma campanha e período, deixando o indicador vazio quando o denominador for zero.

## Públicos planejados, desativados

Só iniciar coleta para personalização após adesão específica e revogável. Não reutilizar eventos antigos de medição. Repetir por serviço e combinar PT e EN. Não usar lista de e-mails do CRM.

| Segmento | Inclusão | Exclusão |
|---|---|---|
| Interesse 30 dias | visita à LP específica | início de formulário nos últimos 14 dias ou lead nos últimos 90 dias |
| Intenção 14 dias | início de formulário na LP específica | lead nos últimos 90 dias |

Conferir page_view, form_start e generate_lead no GA4 e PageView, form_start e Lead na Meta. Separar eventos de teste antes da criação de públicos. No piloto de Pesquisa, manter os públicos fora da segmentação.
