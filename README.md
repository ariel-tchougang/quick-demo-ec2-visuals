# EC2, visually: instance types, pricing options and placement groups

*Version française : [README.fr.md](./README.fr.md)*

**Budget: 3 to 5 minutes per scene**, fourteen scenes picked on the day, in three chapters, in
the order of the course: choosing an instance (reading a name, the families, the processors,
the CPU credits of T instances), pricing options (On-Demand, Savings Plans, Reserved Instances,
Spot, Dedicated Instances, Dedicated Hosts) and placement groups (cluster, spread, partition).
Made for **AWS Cloud Practitioner Essentials** and **AWS Discovery Day**, and also for **AWS
Technical Essentials**, **Architecting on AWS** and **Cloud Operations on AWS**. The scenes
marked "deeper" (4, 7, 12 and 14) are written for the higher-level ones: Architecting on AWS and
Cloud Operations on AWS.

**The point:**
- *Instances:* choose the family by the resource that runs out first; the size then doubles
  everything. A name such as `c7gn.xlarge` tells you all of it.
- *Pricing:* same server, same price list. What changes is what you promise AWS: nothing, a
  term, a budget, or to accept being interrupted.
- *Placement:* close together for speed, or far apart to survive a failure. You choose what you
  can afford to lose.

**No AWS account, no network, no install.** A static page: double-click `index.html`. The story
is the coffee chain of the `coffee-shop` demo: its website, loyalty app, nightly statistics,
till software, sales forecast and order system run on Amazon EC2. Every number comes from small
engines in the page (`assets/instances.js`, `assets/engine.js`) that apply the AWS rules, so when the room asks "and
with a 3-year term?", the answer is computed, not scripted.

> [!WARNING]
> **This is an animation, not a client for AWS.** The page calls no AWS service and creates
> nothing. The rules and limits come from the AWS documentation (checked 2026-12-12 and
> 2026-12-13); some
> values are illustrative and labelled as such. See [How faithful is it?](#how-faithful-is-it).

| Read a name | The families | Cover the curve | Placement groups, side by side |
|---|---|---|---|
| ![Read a name](fallback/en/01-decode.png) | ![The families](fallback/en/02-families.png) | ![Cover the curve](fallback/en/08-layers.png) | ![Placement groups](fallback/en/11-placement.png) |

---

## Run it

Open [`index.html`](./index.html) in a recent browser (Edge, Chrome, Firefox or Safari). No build,
no server, works offline. Double-click the file, or publish the folder on any static host.

Top right: **Index / $** (prices), **EN / FR** (language), 🌙/☀️ (theme). All three are
remembered.

| Address (append to the page URL) | Opens |
|---|---|
| `#decode`, `#layers`, `#spot`, `#placement`… | a scene directly (ids in the menu below) |
| `#placement?strategy=partition`, `#decode?name=r7iz.2xlarge` | a scene with a control already set (the control's id and value) |
| `?lang=fr` / `?lang=en` | the page in French or English |
| `?price=usd` / `?price=index` | prices in dollars or as an index |
| `?theme=dark` / `?theme=light` | night or day mode |
| `?auto=1` | an attract loop: plays every scene in turn (a waiting screen before a session) |
| `?run=1` | every scene already played (used for the screenshots) |

### Two ways to show prices

| Mode | What you see | When to use it |
|---|---|---|
| **Index** (default) | The same usage, all On-Demand = 100. A bill of 62 means 38 % less than On-Demand. | Always: it depends on no Region and no instance price, so it doesn't age. |
| **$** | Dollars for a reference instance: m7i.large, us-east-1, Linux, $0.1008/h (list price, checked 2026-12-12). | When the room wants dollars. Check the price before quoting it. |

Both modes use the same ratios: the average discounts AWS publishes (see
[How faithful is it?](#how-faithful-is-it)). Chapter 1 shows no prices: it is about reading and
choosing.

Keyboard: `←` `→` scenes · `1`…`9`, `0` jump to scenes 1–10 (11–14: arrows or tabs) · `Home`
home page · `Enter` run · `R` reset. In scene 1, type a name in the box and press `Enter`.

---

## Pre-flight (the day before)

1. Open `index.html` **on the machine you'll project from**. Windows 10's emoji font lacks a few
   recent glyphs; the page avoids them, but check once.
2. Choose the theme for the room (day mode for bright rooms and weak projectors), the language,
   and the price mode.
3. Zoom to 110–125 % (`Ctrl +`) if the room is deep. The layout holds down to 1280 px wide.
4. Decide your path (below), and press **R** on each scene you'll use to start from defaults.
5. In dollar mode, check the m7i.large price in `assets/engine.js` (`REF.odHour`) against the
   EC2 pricing page.
6. Copy the folder to a USB stick: it is the demo *and* its fallback.

---

## The menu

Every scene starts from a default that is **already the interesting case**: press `Enter` first,
then follow the click path. Numbers below are in index mode (all On-Demand = 100).

### Chapter 1: choosing an instance

| # | Scene | Min | Click path from defaults | What to say |
| --- | --- | --- | --- | --- |
| 1 | **Read an instance type name** ⭐ (`#decode`) | 3 | `c7gn.xlarge`, the AWS example: the parts show **?**; let the room guess, then Run: series `c` (compute optimized), generation `7`, `g` Graviton, `n` network, size `xlarge` (4 vCPU, 8 GiB). Click `m7i.large`, then `m7i.2xlarge`: everything doubles. Then `r7iz.large`, `i4i.large`, `u7i-12tb.224xlarge`, `mac2-m2pro.metal`, or a name from the room. | "Series, generation, options, size. The series gives the category, the size doubles everything." |
| 2 | **The big families** ⭐ (`#families`) | 4 | Run (loyalty cache, 4 vCPU, 48 GiB): **Memory optimized** lights up; `r7i.2xlarge` fits, C needs `c7i.8xlarge` with **28 idle vCPU**. Workload → *encoding*: C. → *website*: M, exactly. → *2 TiB in memory*: no C, M or R fits, X or U. → *forecast model*: an accelerator. → *roaster simulation*: Hpc. | "Choose by the resource that runs out first. Balanced or unsure: M, then measure." |
| 3 | **Intel, AMD or Graviton?** (`#processors`) | 3 | Run (`m7g.large`, an x86_64 AMI): **refused**, Graviton is arm64. AMI → *arm64*: it launches. AMI → *Windows*: refused, Graviton is Linux only. Processor → *Intel*: Windows runs. Look at the cores: Intel 1 core × 2 threads, Graviton 2 cores × 1 thread, same 2 vCPU. Generation → 5: `m5.large`, no letter. → 9: Graviton only. | "One letter, one processor. Graviton: an arm64 AMI, software built for Arm, Linux only." |
| 4 | **T instances: CPU credits** (`#credits`), deeper | 4 | Run (`t3.micro`, unlimited, lunch rush): never throttled, **70 surplus credits** owed at midnight, paid back by quiet hours. Mode → *standard*: **throttled 75 min** at the 10 % baseline. Instance → `t3.small`: fine. Back to `t3.micro`, unlimited, day → *busy all day*: **290 surplus credits billed**. | "Credits earned below the baseline, spent above it. Unlimited (the T3 default) doesn't throttle, it bills. Steady load: not a T." |

### Chapter 2: pricing options

| # | Scene | Min | Click path from defaults | What to say |
| --- | --- | --- | --- | --- |
| 5 | **Which option for which workload?** (`#choose`) | 3 | Run: the nightly statistics (interruptible, steady) light up **Savings Plans + Spot**. Interrupt → *No*: Savings Plans only. Pattern → *Nobody knows*: On-Demand. Isolation → *Licences per core*: Dedicated Host. | "The choice follows the workload. Most companies combine several options." |
| 6 | **On-Demand, per second** (`#ondemand`) | 3 | Run: **168 hours billed** for 45 of use. Schedule → *weekdays*: −71 %. → *forgotten on Friday*: 108 h. Tests → *10 runs of 40 s*: each billed 60 s. | "No commitment. The first saving is stopping what isn't used. The EBS volume still costs." |
| 7 | **RI or Savings Plans** (`#commit`) — deeper | 4 | Run (3 years, move to Graviton): Standard RI and EC2 Instance SP **❌, 108**: paid for m7i that no longer run. Convertible ✅ 53. Event → *nothing changes*: Standard RI wins (60 % off). → *another Region*: only the Compute SP follows. | "More flexibility, less discount. AWS recommends Savings Plans." |
| 8 | **Cover the curve** ⭐ (`#layers`) | 5 | Run (commitment at the lunch peak, 20): **103**, dearer than On-Demand. Commitment → 6 (the floor): 87, nothing wasted. → 12: 83, the best line this week. Statistics → *Spot*: the best line drops to 7, bill 75. Term → 3 years: best 12, bill 59. | "Commit to the floor you're sure of, not the peak. Peaks On-Demand, what can stop on Spot. Cost Explorer computes the line from your history." |
| 9 | **Spot** ⭐ (`#spot`) | 4 | Run (the website on one Spot instance): the 2-minute notice ⏱, then **the site is down ~8 min**. Workload → *statistics, no checkpoint*: 150 min lost, not finished in 6 h. → *with checkpoints*: done at 4 h 05. → *4 instances, 4 pools*: −25 % for 3 min. Max price → 45 %: interrupted earlier, **by price**. | "Up to 90 % off, for what accepts an interruption. No bidding: you pay the current Spot price. Diversify." |
| 10 | **Who else is on my server?** (`#tenancy`) | 4 | Run (shared, 24 instances): your instances next to other customers'. Tenancy → *Dedicated Instance*, instances → 4: **365**, the $2/h Region fee. → 96: 116. Tenancy → *Dedicated Host*, licences → *ours*: **58**. Instances → 4: 1,380, a host paid whole. | "Shared tenancy is already isolated. Dedicated is for compliance and per-core licences, and a host pays off when it's full." |

### Chapter 3: placement groups

| # | Scene | Min | Click path from defaults | What to say |
| --- | --- | --- | --- | --- |
| 11 | **Side by side** ⭐ (`#placement`) | 5 | 12 instances, one subnet per AZ, 3 AZs. Run (cluster, a rack fails): 10 Gbps per flow, **6 of 12 lost**, AZs b and c empty (*a cluster group can't span AZs*). Failure → *a whole AZ*: **12 of 12**. Placement → *spread*: 4 lost, *none*: 4, *partition*: 4: against an AZ failure, the **subnets** protect you. Failure → *one rack*: spread 1, partition **2, both in a·P1** (8 partitions untouched), none 2, "nothing told you which ones". AZs → 1, *spread*: **only 7 of 12 launch**. Read the *EC2 guarantees* tile each time. | "The AZ comes from your subnets and protects you from an AZ failure. The placement group decides what a rack failure takes." |
| 12 | **Cluster** (`#cluster`) — deeper | 3 | Run (8, then 4 more a week later): **`InsufficientInstanceCapacity`**. Launch → *all in one request*: fine. Tick the rack failure: 4 of 8 down. | "One AZ, one request, one instance type." |
| 13 | **Spread** (`#spread`) | 3 | Run (8 instances, 1 AZ, a rack fails): **the 8th doesn't launch**, the failure takes 1. AZs → 3: 8 running, capacity 21. Failure → *a whole AZ*: 3 of 8 (with 1 AZ: all of them). | "Few critical instances, one rack each. 7 per AZ. The AZs come from your subnets." |
| 14 | **Partition** (`#partition`) — deeper | 4 | Run (1 AZ, Kafka copies at random, a rack fails): **4 topic partitions of 24 stop accepting writes**. Copies → *one per partition number*: 0. Failure → *a whole AZ*: 24 of 24, one AZ is one basket. AZs → 3, failure *a whole AZ*: *one per partition number* **9 blocked** (the number doesn't tell the AZ), *at random* 8, *one per AZ* **0**. | "The group gives each partition its own racks. The application must use it (`broker.rack`); across AZs, the rack names the AZ." |

### Suggested paths

| Slot | Path | Total |
| --- | --- | --- |
| **Cloud Practitioner Essentials**, EC2 (instance types, then pricing) | 1 → 2, then 5 → 8 → 9 → 10 | 7 + 16 min, across the section |
| Cloud Practitioner Essentials, short | 2 → 8 → 9 | 13 min |
| **Discovery Day** | 2, then Home (the hotel) → 8, then 11 | about 14 min |
| **AWS Technical Essentials**, compute module | 1 → 2 → 3, then 5 → 8 → 9, then 11 | 10 + 12 + 5 min |
| **Architecting on AWS**, compute (instance choice, purchase options, placement groups) | 2 → 3, then 7 → 8, then 11 → 12 → 14 | 7 + 9 + 12 min |
| **Cloud Operations on AWS**, cost, performance and resilience | 3 → 4, then 7 → 8 → 9, then 11 → 14 | 7 + 13 + 9 min |

## Minute by minute (Cloud Practitioner Essentials, short path)

| Min | Screen | Say |
| --- | --- | --- |
| 0:00 | Scene 2 (press `2`), `Enter` | "The loyalty cache: memory runs out first." Point at the C row. "28 vCPU paid to do nothing." |
| 1:30 | Workload → *encoding*, `Enter` | "Now CPU runs out first: C." |
| 2:30 | Workload → *forecast model*, `Enter` | "Neither: an accelerator." Then back to the slides' list of families. |
| 3:30 | Home page, the hotel card | "Six ways to pay for the same room." Read two or three lines. |
| 4:15 | Scene 8 (press `8`), `Enter` | "The finance team committed to the lunch peak." Point at the red area. "Paid every hour, used or not." |
| 5:15 | Commitment → 6, `Enter` | "The night floor: never wasted." |
| 6:00 | Commitment → 12, `Enter` | "A bit higher is best: the discount pays for a few unused hours. Cost Explorer computes this." |
| 7:00 | Statistics → Spot, `Enter` | "The nightly statistics can stop and resume: Spot." |
| 8:00 | Scene 9 (press `9`), `Enter` | "One website on one Spot instance." Watch the ⏱. "Two minutes' notice, then gone." |
| 9:30 | Workload → *with checkpoints*, `Enter` | "Interrupted, not lost." |
| 10:30 | Max price → 45 %, `Enter` | "No bidding. A maximum price only adds a reason to be interrupted." |
| 11:30 | Back to the slides | "The family by the resource that runs out first. Then: commit to the floor, Spot for what can stop, On-Demand for the rest." |

## Cut order

1. Scene 9's maximum price step: say it instead.
2. Scene 8's 3-year step.
3. Scene 2: three workloads are enough (cache, encoding, forecast model).
4. Scene 10: keep the shared view and one sentence on dedicated options.

---

## Fallback

- The page has no dependencies: if the projector machine fails, open it from the USB stick on any
  laptop.
- Screenshots of the home page and every scene, already played, in `fallback/en/` and
  `fallback/fr/` (default controls, day mode, index prices). Regenerate after a change with
  `powershell -ExecutionPolicy Bypass -File .\make-fallback.ps1` (add `-Theme dark`, or
  `-Only spot,partition`), or, on Linux, macOS or Git Bash, `./make-fallback.sh`
  (`--theme dark`, `--only spot,partition`). Both need Chrome, Chromium or Edge;
  `BROWSER=/path/to/chrome` picks one explicitly.

---

## How faithful is it?

Checked in the AWS documentation and pricing pages on 2026-12-12 (pricing, placement) and
2026-12-13 (instance types).

| In the page | In reality |
|---|---|
| Scene 1 decodes any name by the convention: series, generation, options, size. | The convention is AWS's (*Amazon EC2 instance type naming conventions*). A name that decodes doesn't prove the type exists: the page says so and points at `describe-instance-types`. A letter missing from the naming table (the `h` of `u7inh`) shows as unknown. |
| vCPU and memory: read from the AWS tables for about sixty types; otherwise computed for C, M and R from generation 5 (`xlarge` = 4 vCPU, `Nxlarge` = 4 × N, 2 / 4 / 8 GiB per vCPU). | The rule holds in every table read (c7i, m7i, r7i, c7g, m7g, r7g, m5, c5, r5…). Variants with `e`, other families and older generations don't follow it, so the page computes nothing for them. |
| Scene 2: the smallest 7th-generation Intel size that covers the vCPU and the memory. | Real sizes. A real choice also weighs network and EBS bandwidth, price and measured use (AWS Compute Optimizer). Some families have sizes in between (`c5.9xlarge`). |
| Scene 3: the launch is refused with an AMI of the other architecture, or Windows on Graviton. | Real requirements: an arm64 AMI for Graviton, Linux only. The exact error message isn't reproduced. Processors, cores and threads come from the AWS tables. |
| Scene 4: a day in 15-minute steps; with no credits left, the CPU drops to the baseline at once. | The rules are the documented ones: earning rate, a balance capped at 24 hours of earnings, baseline, surplus paid down by later earnings, charged above 24 hours of earnings (end of the hour) or at stop. Credits are earned and spent at millisecond resolution, and the drop is gradual (*"gradually comes down to baseline"*). The day profiles are illustrative. |
| Discounts: Standard RI 40 % (1 year) / 60 % (3 years), Convertible 31 % / 54 %. | These are the **averages** AWS publishes on the Reserved Instances pricing page. Maximums: 72 % (Standard RI, EC2 Instance Savings Plans), 66 % (Convertible RI, Compute Savings Plans). Your instance's rates differ. |
| EC2 Instance SP = Standard RI rates; Compute SP = Convertible RI rates. | A simplification: AWS aligns their maximum discounts, not every rate. Compute SP rates on Fargate and Lambda are different. |
| A commitment is drawn as a number of instances. | A Savings Plan is a commitment in **$ per hour**, for 1 or 3 years; usage beyond it is billed On-Demand. All, partial or no upfront: the page uses no upfront. |
| The Spot price moves slowly around 42 % of On-Demand; pool A is reclaimed after 2 h 30. | The price is set by EC2 and adjusted gradually based on long-term supply and demand (up to 90 % off). Interruptions mostly happen when EC2 needs the capacity back; their timing is illustrative. The **two-minute notice** is real. |
| No bidding; an optional maximum price. | Real. No maximum price is AWS's recommendation; you always pay the current Spot price. |
| Dedicated Instance = On-Demand + 10 %; a host = 96 instances + 10 %. | **Illustrative.** Real and verified: the **$2 per hour per Region** fee for Dedicated Instances, **96 m7i.large per m7i host** (2 sockets, 96 cores), Windows licence included at **$0.046 per vCPU-hour**. |
| Your own Windows Server licences only apply on a Dedicated Host. | Simplified: BYOL on Dedicated Instances is "partial" (SQL Server with License Mobility, Windows VDA); per-core Windows Server licences need visible cores. Microsoft's licence terms decide. |
| Racks of 8 slots; instances numbered on them. | A picture. AWS documents racks "with their own network and power" for spread and partition groups, not how many racks or slots there are. |
| Cluster: instances on two neighbouring racks. | AWS says "close together inside an Availability Zone", not "one rack". The 10 Gbps vs 5 Gbps single-flow figures are real (enhanced networking). |
| Without a placement group, two instances share a rack. | EC2 *tries* to spread instances across hardware; the page shows the case where it doesn't, because nothing guarantees it. |
| Instances dealt in turn to 3 AZs, one subnet each. | That's what you get by launching into one subnet per AZ (or an Auto Scaling group over them). The AZ comes from the subnet, not from the placement group. |
| Partitions drawn P1 to P3 in each AZ. | Each AZ has its own racks, so its own racks per partition. The documentation doesn't say how partition numbers relate across AZs. |
| Kafka copies: one per partition number, or one per AZ. | `broker.rack` set to the partition number (from the instance metadata) or to the AZ. The page picks brokers for the copies itself; Kafka's assignment differs in detail, not in what a failure can take. |
| The 8th spread instance shows an error. | Real limit: 7 running instances per AZ per group; AWS documents that the 8th "does not launch". |
| The cluster add-on fails with `InsufficientInstanceCapacity`. | The documented risk of adding instances later; the error code is EC2's capacity error. AWS advises stopping and starting all the group's instances, then trying again. |
| Forecast job: 40 min inside the group, 64 outside. | Illustrative. |

**Deliberately not shown:** prices of instance types and of surplus credits (chapter 1 is about
reading and choosing), Mac and U instances in detail, FPGA, network and EBS bandwidth per size,
CPU options (disabling threads), T2 launch credits (cited), the Reserved Instance Marketplace
(cited), On-Demand Capacity
Reservations (cited), Capacity Blocks for ML, SageMaker and database Savings Plans, host-level
spread on Outposts, the payment options' exact rates.

---

## Questions you'll get

**"What is a vCPU?"** A thread: *"Each thread is represented as a virtual CPU (vCPU) on the
instance."* On Intel, 1 core = 2 threads = 2 vCPU; on Graviton (and on AMD from `m7a`), 1 core =
1 vCPU ([Optimize CPU options](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/instance-optimize-cpu.html)).

**"Can I change the type of a running instance?"** Stop it, change the type, start it again
(EBS-backed instances). The new type must support the AMI's architecture: moving to Graviton
means a new arm64 AMI, not a type change.

**"Which generation should I take?"** The latest, unless you have a reason: previous generations
*"are still fully supported"*, and AWS *"encourage[s] you to use the latest generation of
instances to get the best performance"*.

**"Why is my t3 slow in the afternoon?"** In standard mode, its credits ran out and it fell back
to its baseline. Watch `CPUCreditBalance` in CloudWatch. In unlimited mode (the T3 default), it
isn't throttled, but the surplus is billed if the 24-hour average stays above the baseline.

**"Can I bid for Spot?"** Not any more. You pay the Spot price in effect, set by EC2 and adjusted
gradually. You may set a maximum price, but AWS recommends not to: it only adds a reason to be
interrupted ([Spot Instances, EC2 User Guide](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-spot-instances.html)).

**"Savings Plans or Reserved Instances?"** *"We recommend Savings Plans over Reserved
Instances"* (EC2 User Guide). Same maximum discounts, more flexibility. RIs remain for specific
cases, for example a **zonal** RI that also reserves capacity in one AZ.

**"Does a Savings Plan guarantee capacity?"** No: it is a discount. For capacity in an AZ, use an
On-Demand Capacity Reservation (or a zonal RI).

**"Is shared tenancy secure?"** Yes: instances are isolated from each other by the hypervisor.
Dedicated options answer compliance rules and licences, not a security gap.

**"Is a stopped instance free?"** Its compute is. Its EBS volumes (and Elastic IP addresses) are
still billed.

**"Does a spread group spread my instances across AZs?"** No: the AZs come from the subnets you
launch into. Inside each AZ, the group keeps one instance per rack.

**"How many instances in a placement group?"** Cluster: what fits close together in one AZ.
Spread: 7 running per AZ per group. Partition: 7 partitions per AZ, instances limited only by
your account limits.

**"Does a placement group cost anything?"** No. An instance belongs to one group at a time, and
Dedicated Hosts can't be launched in a placement group.

---

## Going further

- The `coffee-shop` demo (Amazon SQS, Amazon SNS, ELB and Auto Scaling) uses the same coffee chain.
- AWS docs: [Amazon EC2 instance types](https://docs.aws.amazon.com/ec2/latest/instancetypes/instance-types.html),
  [Instance type naming conventions](https://docs.aws.amazon.com/ec2/latest/instancetypes/instance-type-names.html),
  [Burstable performance instances](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/burstable-performance-instances.html),
  [AWS Graviton](https://aws.amazon.com/ec2/graviton/),
  [Amazon EC2 pricing](https://aws.amazon.com/ec2/pricing/),
  [Savings Plans](https://docs.aws.amazon.com/savingsplans/latest/userguide/what-is-savings-plans.html),
  [Reserved Instances](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-reserved-instances.html),
  [Spot Instances](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-spot-instances.html),
  [Dedicated Instances](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/dedicated-instance.html),
  [Dedicated Hosts](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/dedicated-hosts-overview.html),
  [Placement groups](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/placement-groups.html).

## Under the hood

```text
quick-demo-ec2-visuals/
├── index.html                the page (no build, classic scripts, works from file://)
├── assets/
│   ├── i18n.js               English/French helpers, number and price formatting (index or $)
│   ├── instances.js          chapter 1 rules: name decoder, families, processors, CPU credits (no DOM)
│   ├── engine.js             chapters 2 and 3: the rules and the numbers, no DOM (runs under Node for the tests)
│   ├── charts.js             SVG time-series charts and stat tiles
│   ├── scenes-instances.js   scenes 1-4
│   ├── scenes-pricing.js     scenes 5-10
│   ├── scenes-placement.js   scenes 11-14
│   ├── overview.js           the home page
│   ├── app.js                navigation, language, prices, theme, keyboard, attract loop
│   └── styles.css            day and night themes
├── tests/
│   ├── instances.test.js     chapter 1: one test per behaviour the page claims
│   ├── engine.test.js        chapters 2 and 3: one test per behaviour the page claims
│   └── ui.test.js            renders every scene, every combination, both languages and price modes
├── fallback/en, fallback/fr  screenshots of every page, already played
└── make-fallback.sh / .ps1   regenerate the screenshots (headless Chrome or Edge)
```

Run the tests with Node.js 18 or later, from this folder:

```bash
node --test
```
