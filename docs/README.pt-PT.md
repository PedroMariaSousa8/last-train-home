[![Last Train Home · Lisboa e Porto. Um comboio atravessa o rio à noite.](cover.png)](https://last-train-home-pt.vercel.app/#r=0&lang=pt)

**[Abrir Lisboa](https://last-train-home-pt.vercel.app/#r=0&lang=pt)** · **[Abrir Porto](https://last-train-home-pt.vercel.app/#r=1&lang=pt)** · [English](../README.md) · [Metodologia](method.md) · [Fontes](method.md#attribution)

# Quem ainda consegue voltar para casa depois do bis?

O Last Train Home mostra até onde é possível chegar de transportes públicos depois de um concerto em Lisboa ou no Porto. Escolhe o recinto, indica a hora a que contas sair e avança o relógio para veres que zonas vão perdendo as últimas ligações.

## Uma noite na MEO Arena

Na noite de **29 de dezembro de 2026**, quem saísse da MEO Arena às 23h30 conseguia chegar em 90 minutos a zonas onde viviam cerca de **1,61 milhões de pessoas**. À 1h00 da manhã, esse número descia para **321 mil**.

![Três mapas de Lisboa. A população abrangida passa de 1 607 322 às 23h30 para 1 118 488 às 00h15 e 321 381 à 1h00.](coverage.png)

<sub>O ponto amarelo assinala a MEO Arena. A azul estão as zonas residenciais acessíveis. Os totais abrangem toda a área metropolitana, incluindo zonas fora do mapa. © Contribuidores do OpenStreetMap · Eurostat 2021 · [Fontes](method.md#attribution)</sub>

**E se o comboio partisse dez minutos mais tarde?** Segundo o modelo, o percurso a pé da MEO Arena até à estação do Oriente demora quase dez minutos. Quem sai à 1h00 perde o comboio da 1h08 para Sintra. Se esse comboio partisse à 1h18, seria possível chegar a zonas onde vivem **mais 463 mil pessoas**.

A estimativa refere-se à população das zonas abrangidas. O modelo não prevê o número de passageiros nem avalia a viabilidade operacional da alteração. [Reproduzir os cálculos](method.md#meo-arena).

## Explorar o mapa

Escolhe um dos [20 recintos](../public/venues.js), pesquisa uma rua ou paragem ou toca no mapa. Os cálculos são feitos no teu dispositivo.

| Pergunta | Como descobrir |
| --- | --- |
| Posso ficar mais cinco minutos? | Os pontos a laranja mostram onde deixas de conseguir chegar se saíres mais tarde. Escolhe um destino para veres os percursos a pé e os transbordos. |
| A que horas deve acabar o concerto? | **Fim de um evento** compara horários de cinco em cinco minutos e dá margem para sair do recinto. |
| Que zonas perdem primeiro a última ligação? | **Últimas ligações** agrupa os pontos residenciais por concelho e pela hora limite de saída. |
| O que mudaria com mais um autocarro? | Em **Simular alterações**, muda a hora de uma partida, acrescenta uma circulação ou cancela-a. Podes exportar os resultados em CSV ou GeoJSON. |

> **Rede parcial com horários previstos.** Faltam o Metro de Lisboa, o Metro do Porto e a Transtejo Soflusa. A cinzento estão os pontos para os quais o modelo não encontrou uma ligação nas condições escolhidas. Confirma os horários com o operador antes de viajar. [Cobertura e limitações](method.md#coverage)

[Lisboa no telemóvel](lisboa.png) · [Porto no computador](porto.png) · [Privacidade](https://last-train-home-pt.vercel.app/privacidade.html)

## Executar localmente

O repositório inclui os mapas e os horários. Basta ter o Python 3 instalado.

```sh
git clone https://github.com/PedroMariaSousa8/last-train-home.git
cd last-train-home
python3 -m http.server 8080 --directory public
```

Abre [localhost:8080](http://localhost:8080/#r=0&lang=pt). Para correr os testes, usa `node --test` com o Node.js 22 ou posterior.

[Motor de cálculo](../public/engine.js) · [Atualização de dados](method.md#updates) · [Como contribuir](../CONTRIBUTING.md) · [Histórico](../CHANGELOG.md)

O código original está disponível sob a [licença MIT](../LICENSE). Os horários, os mapas, os dados censitários e os recursos de terceiros têm [condições de utilização próprias](method.md#attribution).
