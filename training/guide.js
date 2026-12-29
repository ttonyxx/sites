// The Guide tab: why the plan is built this way, how to use it, and where the claims come from.
import { DRILLS } from "./plan.js";

const a = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
const drills = Object.values(DRILLS).map((d) => `<li><b>${d.name}</b> <span>${d.how.join(" ")}</span></li>`).join("");

export const GUIDE = `<article class="guide">
  <header class="hero"><h1>Guide</h1></header>

  <section><h2>How to use this</h2>
    <p>Open Today and do what it says. Miss a day, or a week, and the next session simply waits for you.</p>
    <p>Set your weights once per exercise, tap each set as you finish it, then say whether the last one was too easy, right or too hard. That answer picks your next weight: one step up, the same, or one step down. Two sessions in a row marked right also earn a step up.</p>
    <p>If a week gets short, do the sessions in order and let the last ones go. The first is always the one that matters most.</p>
  </section>

  <section><h2>Why it is built this way for you</h2>
    <p><b>Climbing comes first.</b> You are close to hanging one arm on a 20 mm edge. ${a("https://ukbouldering.com/board/index.php/topic,33968.msg691070.html", "One climber's rough estimate from Lattice's data")} puts typical V10 climbers nearer 85% of bodyweight on that hang. It is not an official chart, but it suggests that your fingers are ahead of your grade. So hard board climbing, body tension and big moves lead every week, and fingers get one focused session.</p>
    <p><b>Your one-arm hang still gets its push.</b> Weeks 6 to 8 are built around it, and small doses hold it after that.</p>
    <p><b>Pull-ups depend on your test.</b> In ${a("https://latticetraining.com/blog/pull-ups-dimishing-returns", "Lattice's 733 tests")}, a stronger two-rep pull-up went with harder climbing up to about 165% of bodyweight for men and 135% for women, and little past that. Below your goal you get four heavy sets, above it two.</p>
    <p><b>The order of the phases is Paradigm's.</b> ${a("https://www.paradigmclimbing.com/", "Paradigm Climbing")} runs capacity, then strength, then power, then performance, and puts the main climbing session ahead of everything else when time is short. This is not one of their programs. It follows what they publish, with the exercises and amounts chosen for you.</p>
  </section>

  <section><h2>Fingers</h2>
    <dl>
      <dt>Good</dt><dd>Train as written.</dd>
      <dt>Stiff</dt><dd>Hangs become easy ones with your feet on the floor. Climb a grade down on open hands and skip small crimps.</dd>
      <dt>Sore</dt><dd>No hangs and no board. Train everything else.</dd>
    </dl>
    <p>Stop at once for a pop, sharp pain, or pain that makes you change how you grip. If a finger joint stays swollen or sore for more than a week or two, see a physio who works with climbers. These are common-sense rules, not tested cut-offs.</p>
  </section>

  <section><h2>Effort</h2>
    <p>After each session you rate the whole thing from 1 to 10. For single sets, "2 reps in the tank" means you could have done two more. Hangs should end with about 2 seconds left. Nothing in this plan goes to failure except the tests.</p>
  </section>

  <section><h2>Going outside</h2>
    <p>Tap "Climbing outside instead" and the day counts as one of that week's board sessions. Try not to do limit climbing the day before. When a move stops you, film it, then copy it on the board in weeks 6 to 8.</p>
  </section>

  <section><h2>The six drills</h2>
    <p>From Charlie Schreiber of Paradigm. The videos are ${a("https://www.crimpd.com/blog/new-paradigm-climbing-playlist/", "free in the Crimpd app")}.</p>
    <ul class="drills">${drills}</ul>
  </section>

  <section><h2>What the research says</h2>
    <ul class="facts-list">
      <li>Hangs plus climbing raised finger strength more than climbing alone over 10 weeks, in ${a("https://pmc.ncbi.nlm.nih.gov/articles/PMC9092147/", "35 climbers")}.</li>
      <li>Over 4 weeks, hangs at full effort and at 80% both raised top strength. Hangs at 60% did not, in ${a("https://pmc.ncbi.nlm.nih.gov/articles/PMC9039162/", "54 climbers")}. That is why the base phase uses hard repeaters.</li>
      <li>In ${a("https://link.springer.com/article/10.1186/s40798-024-00793-7", "Crimpd training logs")}, climbers who did both max hangs and frequent easy hangs gained the most. This looked back at logs, so it cannot prove the hangs were the cause. It is why easy hangs are optional here. Lattice's advice is to ${a("https://latticetraining.com/blog/abrahangs-why-so-divisive-and-do-they-actually-work", "keep one day a week free of finger loading")}.</li>
      <li>Four weeks of finger training made ${a("https://pubmed.ncbi.nlm.nih.gov/28945641/", "14 elite climbers")} 27 to 32% faster at building force. It is a small study.</li>
      <li>Fast finger training made ${a("https://www.frontiersin.org/articles/10.3389/fphys.2024.1461820/full", "31 strong climbers")} stronger but not better at bouldering than bouldering alone. Another reason the climbing leads.</li>
      <li>Before a peak, the best results came from two weeks with 41 to 60% less volume at the same intensity, across ${a("https://pubmed.ncbi.nlm.nih.gov/17762369/", "27 studies")} in other sports. The last three weeks follow that.</li>
      <li>Easier weeks are common practice, but ${a("https://pmc.ncbi.nlm.nih.gov/articles/PMC10511399/", "the evidence for them is thin")}. Here they keep the weights and cut the amount.</li>
      <li>You will not find an injury-risk score here. The popular one, which divides this week's load by the last month's, ${a("https://iris.univr.it/handle/11562/1139126", "does not predict injury well")}.</li>
    </ul>
  </section>

  <section><h2>If you want the real thing</h2>
    <p>What Paradigm sells, with prices seen in December 2026.</p>
    <table class="styles"><thead><tr><th>Program</th><th>Price</th></tr></thead><tbody>
      <tr><td>Bouldering Progression Formula<small>A year in their app, with a V7 to V9 track</small></td><td>$1,497 a year</td></tr>
      <tr><td>Rocklands Ready<small>6 weeks before a bouldering trip</small></td><td>$99</td></tr>
      <tr><td>Full Spectrum 1 and 2<small>5 weeks each, broader base</small></td><td>$99 each</td></tr>
      <tr><td>Custom plan<small>Written for you, 9 weeks at a time</small></td><td>From $500</td></tr>
    </tbody></table>
    <p>${a("https://www.paradigmclimbing.com/", "paradigmclimbing.com")}</p>
  </section>
</article>`;
