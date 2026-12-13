/* The home page: the three chapters, the hotel analogy, the numbers to remember. */
(function (global) {
  'use strict';

  const { tr, esc, md } = global.H;

  const TEASER = {
    decode: { en: '`c7gn.xlarge`: series, generation, options, size. Let the room guess each part.', fr: '`c7gn.xlarge` : série, génération, options, taille. La salle devine chaque partie.' },
    families: { en: 'Eight workloads of the coffee chain, six categories. Which resource runs out first?', fr: 'Huit charges de la chaîne de cafés, six catégories. Quelle ressource s’épuise en premier ?' },
    processors: { en: 'One letter: `i`, `a` or `g`. And an AMI that refuses to boot.', fr: 'Une lettre : `i`, `a` ou `g`. Et une AMI qui refuse de démarrer.' },
    credits: { en: 'A t3 at the lunch rush: throttled, or billed for its surplus?', fr: 'Une t3 au coup de feu de midi : bridée, ou facturée pour son surplus ?' },
    choose: { en: 'Three questions about a workload, six options. Which ones light up?', fr: 'Trois questions sur une charge, six options. Lesquelles s’allument ?' },
    ondemand: { en: 'A dev instance, billed per second. The one nobody stopped on Friday.', fr: 'Une instance de dev, facturée à la seconde. Celle que personne n’a arrêtée vendredi.' },
    commit: { en: 'Four ways to promise, one change of plan. Which discount survives?', fr: 'Quatre façons de s’engager, un changement de cap. Quelle remise survit ?' },
    layers: { en: 'A week of the coffee chain’s load. Where to put the commitment line.', fr: 'Une semaine de charge de la chaîne de cafés. Où placer la ligne d’engagement.' },
    spot: { en: 'Spare capacity at a discount, until EC2 needs it back. Two minutes’ notice.', fr: 'La capacité inutilisée à prix cassé, jusqu’à ce qu’EC2 la reprenne. Deux minutes de préavis.' },
    tenancy: { en: 'Shared, Dedicated Instance or Dedicated Host, for the till software and its per-core licences.', fr: 'Partagé, Dedicated Instance ou Dedicated Host, pour le logiciel de caisse et ses licences par cœur.' },
    placement: { en: 'Twelve instances over three AZs, three ways to place them. Then a rack fails, or a whole AZ.', fr: 'Douze instances sur trois AZ, trois façons de les placer. Puis une baie tombe, ou une AZ entière.' },
    cluster: { en: 'Close together for speed. And the 4 instances added too late.', fr: 'Serrées pour la vitesse. Et les 4 instances ajoutées trop tard.' },
    spread: { en: 'Never two on the same rack. The eighth instance that doesn’t launch.', fr: 'Jamais deux sur la même baie. La huitième instance qui ne démarre pas.' },
    partition: { en: 'Kafka on 30 nodes: copies placed by partition, or at random.', fr: 'Kafka sur 30 nœuds : copies rangées par partition, ou au hasard.' },
  };

  const HOTEL = [
    ['On-Demand', { en: 'the posted rate, by the night. Arrive and leave when you like.', fr: 'le prix affiché, à la nuit. On arrive et on part quand on veut.' }],
    ['Savings Plans', { en: 'a budget per hour promised to the chain, spent in any of its hotels.', fr: 'un budget horaire promis à la chaîne, dépensé dans n’importe lequel de ses hôtels.' }],
    ['Reserved Instances', { en: 'a yearly contract for one type of room, in one hotel.', fr: 'un contrat annuel pour un type de chambre, dans un hôtel.' }],
    ['Spot', { en: 'the unsold rooms at up to −90 %, but you may be asked to leave with two minutes’ notice.', fr: 'les chambres invendues jusqu’à −90 %, mais on peut vous demander de partir avec deux minutes de préavis.' }],
    ['Dedicated Instances', { en: 'a floor kept for your company only; you don’t choose which one.', fr: 'un étage réservé à votre seule entreprise ; vous ne choisissez pas lequel.' }],
    ['Dedicated Hosts', { en: 'the whole building: you know how many rooms it has, and you bring your own furniture (licences).', fr: 'le bâtiment entier : vous savez combien il a de chambres, et vous apportez vos meubles (vos licences).' }],
  ];

  const NUMBERS = [
    ['6', { en: 'instance categories: general, compute, memory, storage, accelerated, HPC', fr: 'catégories d’instances : usage général, calcul, mémoire, stockage, accéléré, HPC' }],
    ['2 / 4 / 8', { en: 'GiB per vCPU in C / M / R', fr: 'Gio par vCPU en C / M / R' }],
    ['1', { en: 'CPU credit = 1 vCPU at 100 % for 1 minute', fr: 'crédit CPU = 1 vCPU à 100 % pendant 1 minute' }],
    ['72 %', { en: 'maximum discount: Standard RI, EC2 Instance Savings Plans', fr: 'remise maximale : RI Standard, EC2 Instance Savings Plans' }],
    ['66 %', { en: 'maximum discount: Convertible RI, Compute Savings Plans', fr: 'remise maximale : RI Convertible, Compute Savings Plans' }],
    ['90 %', { en: 'maximum discount: Spot', fr: 'remise maximale : Spot' }],
    ['1 / 3', { en: 'years: the commitment terms', fr: 'ans : les durées d’engagement' }],
    ['60 s', { en: 'minimum billed, then per second (On-Demand)', fr: 'minimum facturé, puis à la seconde (On-Demand)' }],
    ['2 min', { en: 'Spot interruption notice', fr: 'préavis d’interruption Spot' }],
    ['$2 / h', { en: 'per Region while a Dedicated Instance runs', fr: 'par Région tant qu’une Dedicated Instance tourne' }],
    ['7', { en: 'running instances per AZ in a spread group', fr: 'instances en marche par AZ dans un groupe spread' }],
    ['7', { en: 'partitions per AZ in a partition group', fr: 'partitions par AZ dans un groupe partition' }],
    ['10 / 5', { en: 'Gbps per flow inside / outside a cluster group', fr: 'Gbit/s par flux dans / hors d’un groupe cluster' }],
  ];

  function render(scenes) {
    const card = (sc, i) => `<button type="button" class="scene-card" data-page="${i + 1}">
      <span class="sc-num">${i + 1}</span>
      <span class="sc-body"><span class="sc-title">${md(tr(sc.title))}${sc.star ? ' ⭐' : ''}</span>
        <span class="sc-teaser">${md(tr(TEASER[sc.id] || ''))}</span></span>
      <span class="sc-min">${sc.minutes} min</span></button>`;
    const chapter = (id, title, lede) => `<section class="chapter">
        <h2 class="ov-h">${tr(title)}</h2>
        <p class="chapter-lede">${md(tr(lede))}</p>
        <div class="scene-cards">${scenes.map((sc, i) => (sc.chapter === id ? card(sc, i) : '')).join('')}</div>
      </section>`;
    const hotel = HOTEL.map(([k, t]) => `<div class="num-row"><span class="num-big small">${esc(k)}</span><span>${md(tr(t))}</span></div>`).join('');
    const numbers = NUMBERS.map(([n, t]) => `<div class="num-row"><span class="num-big">${esc(global.L.lang === 'fr' ? n.replace('Gbps', 'Gbit/s') : n)}</span><span>${md(tr(t))}</span></div>`).join('');
    return `
      <section class="hero">
        <h1>${tr({ en: 'EC2, visually', fr: 'EC2, en visuel' })}</h1>
        <p class="lede">${md(tr({ en: 'The coffee chain runs its website, its loyalty app, its nightly statistics and its till software on Amazon EC2. Fourteen short simulations: which servers to choose, how to pay for them, and where to put them. Every number is computed from the AWS rules: change a control, and the answer changes for real.', fr: 'La chaîne de cafés fait tourner son site, son appli fidélité, ses statistiques de nuit et son logiciel de caisse sur Amazon EC2. Quatorze courtes simulations : quels serveurs choisir, comment les payer, et où les placer. Chaque chiffre est calculé à partir des règles d’AWS : changez un réglage, la réponse change vraiment.' }))}</p>
      </section>
      <div class="ov-grid">
        <div>
          ${chapter('instances', { en: 'Chapter 1 · Choosing an instance', fr: 'Chapitre 1 · Choisir l’instance' },
            { en: '*Choose the family by the resource that runs out first; the size then doubles everything.*', fr: '*On choisit la famille d’après la ressource qui s’épuise en premier ; la taille, ensuite, double tout.*' })}
          ${chapter('pricing', { en: 'Chapter 2 · Pricing options', fr: 'Chapitre 2 · Options de tarification' },
            { en: '*Same server, same price list. What changes is what you promise AWS: nothing, a term, a budget, or to accept being interrupted.*', fr: '*Le même serveur, la même grille. Ce qui change, c’est ce que vous promettez à AWS : rien, une durée, un budget, ou d’accepter d’être interrompu.*' })}
          ${chapter('placement', { en: 'Chapter 3 · Placement groups', fr: 'Chapitre 3 · Placement groups' },
            { en: '*Close together for speed, or far apart to survive a failure: you choose what you can afford to lose.*', fr: '*Serrées pour la vitesse, ou éloignées pour survivre à une panne : vous choisissez ce que vous pouvez vous permettre de perdre.*' })}
        </div>
        <div class="ov-side">
          <section class="card numbers hotel"><h2>${tr({ en: 'If EC2 were a hotel', fr: 'Si EC2 était un hôtel' })}</h2>${hotel}</section>
          <section class="card numbers"><h2>${tr({ en: 'Numbers to remember', fr: 'Les chiffres à retenir' })}</h2>${numbers}</section>
        </div>
      </div>`;
  }

  global.OVERVIEW = { render };
})(window);
