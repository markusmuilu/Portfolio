import { useMemo, useState } from "react";
import Src from "./Src";
import { MODELS, isHit, pct } from "../lib/ledger";

// The season game by game, as the old Power BI report and the Streamlit app showed it: the games coming up with each
// model's pick, and every played game with its score and whether each model called it.
//   games:    { d, t, h, a, hw, hs, as, pm, ps, oh, oa, pa, xo }   (see lib/ledger.js; hs/as scores, pa predicted at,
//             xo [home, away] players removed as out). Last season's backtest rows have no t, scores, pa or xo.

const fiTime = (iso) =>
  new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Helsinki" });
const fiDay = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Helsinki" });
const usDay = (d) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

const pick = (g, key, home = g.h, away = g.a) =>
  g[key] == null ? null : g[key] >= 0.5 ? { team: home, p: g[key] } : { team: away, p: 1 - g[key] };

function groupBy(rows, key) {
  const out = [];
  for (const r of rows) {
    const k = key(r);
    if (!out.length || out[out.length - 1].key !== k) out.push({ key: k, rows: [] });
    out[out.length - 1].rows.push(r);
  }
  return out;
}

function Pick({ g, k, played }) {
  const p = pick(g, k);
  if (!p) return <span className="na">n/a</span>;
  const hit = played ? isHit(g, k) : null;
  return (
    <span className={`gl-pick${hit === true ? " ok" : hit === false ? " miss" : ""}`}>
      {p.team} {pct(p.p, 0)}
      {hit != null && <span className="gl-mark" aria-label={hit ? "called right" : "called wrong"}>{hit ? "✓" : "✗"}</span>}
      {k === "ps" && g.psr === "early" && <span className="gl-early"> early</span>}
    </span>
  );
}

// Games coming up: every game that has a prediction right now, grouped by US game day so one night of games in
// Finland stays together (a slate runs from the Finnish evening past midnight). Games still waiting for one team's
// previous game are not listed; the legend says when they get theirs.
const noMargin = (g) => (g.oh && g.oa ? 1 / g.oh / (1 / g.oh + 1 / g.oa) : null);

function Market({ g, played }) {
  const p = noMargin(g);
  if (p == null) return <span className="na">{played ? "none" : "with the final"}</span>;
  const side = p >= 0.5 ? { team: g.h, p } : { team: g.a, p: 1 - p };
  const hit = played ? (p >= 0.5) === (g.hw === 1) : null;
  return (
    <>
      <span className={`gl-pick${hit === true ? " ok" : hit === false ? " miss" : ""}`}>
        {side.team} {pct(side.p, 0)}
        {hit != null && <span className="gl-mark" aria-label={hit ? "called right" : "called wrong"}>{hit ? "✓" : "✗"}</span>}
      </span>
      <span className="gl-odds">
        {g.oa.toFixed(2)} / {g.oh.toFixed(2)}
      </span>
    </>
  );
}

// Pinnacle's record on the counted games that had a price.
const marketRight = (rows) => {
  const priced = rows.filter((g) => noMargin(g) != null);
  return { right: priced.filter((g) => (noMargin(g) >= 0.5) === (g.hw === 1)).length, of: priced.length };
};

const nightLabel = (rows) => {
  const first = fiDay(rows[0].t);
  const last = fiDay(rows[rows.length - 1].t);
  return first === last ? first : `${first} to ${last}`;
};

export function NextGames({ games }) {
  const now = Date.now();
  const rows = games
    .filter((g) => g.hw == null && g.pm != null && g.t && new Date(g.t).getTime() > now - 3 * 3600e3)
    .sort((x, y) => x.d.localeCompare(y.d) || x.t.localeCompare(y.t));
  const days = groupBy(rows, (g) => g.d);
  return (
    <div className="gl">
      <div className="gl-legend">
        <span>
          These are all the games with a prediction right now. A game gets its early prediction once both teams have
          played their previous game, and its final one 60 to 75 minutes before tip-off after reading ESPN's injury list; the
          record counts the final one. Pinnacle, read with the final prediction, is the bookmaker's win probability with its margin (about 2.5%)
          removed, odds away / home below it. Times are Finnish time.
        </span>
      </div>
      {!rows.length && <p className="note">No predictions out right now. The next ones come once both teams have played their previous game.</p>}
      {days.map((day) => (
        <section key={day.key} className="gl-day">
          <h4>
            {usDay(day.key)} US games <span className="gl-night">· in Finland {nightLabel(day.rows)}</span>
          </h4>
          {day.rows.map((g) => (
            <div key={g.t + g.h} className="gl-row next">
              <span className="gl-time">{fiTime(g.t)}</span>
              <span className="gl-game">
                {g.a} at {g.h}
                <span className={`gl-round ${g.r === "early" ? "early" : "final"}`}>
                  {g.r === "early" ? `early, final by ${fiTime(new Date(new Date(g.t).getTime() - 3600e3).toISOString())}` : "final"}
                </span>
              </span>
              <span className="gl-cell">
                <small>Main</small>
                <Pick g={g} k="pm" />
              </span>
              <span className="gl-cell">
                <small>Shadow</small>
                <Pick g={g} k="ps" />
              </span>
              <span className="gl-cell">
                <small>Pinnacle</small>
                <Market g={g} />
              </span>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

// One played game: score, both picks and Pinnacle's with right or wrong, and anything that makes it not count.
function PlayedRow({ g }) {
  const out = (g.xo || [])
    .map((names, i) => (names?.length ? `${i === 0 ? g.h : g.a} ${names.join(", ")}` : null))
    .filter(Boolean);
  return (
    <div className={`gl-row${g.r === "reconstructed" ? " recon" : ""}`}>
      <span className="gl-game">
        <span className={g.hw === 0 ? "win" : ""}>{g.a}</span>
        {g.as != null && <span className="gl-score">{g.as}</span>}
        <span className="gl-at">at</span>
        <span className={g.hw === 1 ? "win" : ""}>{g.h}</span>
        {g.hs != null && <span className="gl-score">{g.hs}</span>}
        {g.r === "reconstructed" && <Src kind="backtest" />}
      </span>
      <span className="gl-cell">
        <small>Main</small>
        <Pick g={g} k="pm" played />
      </span>
      <span className="gl-cell">
        <small>Shadow</small>
        <Pick g={g} k="ps" played />
      </span>
      <span className="gl-cell">
        <small>Pinnacle</small>
        <Market g={g} played />
      </span>
      {g.early && (
        <span className="gl-out">
          Early prediction: Main {pick(g.early, "pm", g.h, g.a).team} {pct(pick(g.early, "pm", g.h, g.a).p, 0)}
          {g.early.ps != null && `, Shadow ${pick(g.early, "ps", g.h, g.a).team} ${pct(pick(g.early, "ps", g.h, g.a).p, 0)}`}
        </span>
      )}
      {g.psr === "early" && (
        <span className="gl-out">Shadow's final prediction failed, so its early one is shown and counted.</span>
      )}
      {g.r === "early" && (
        <span className="gl-out">Only the early prediction was made; the final one was missed, so this game is not in the record.</span>
      )}
      {g.ob && (
        <span className="gl-out">
          No Pinnacle price was stored for this game. The price shown is {g.ob}'s closing line, added afterwards.
        </span>
      )}
      {out.length > 0 && <span className="gl-out">Ruled out before the prediction: {out.join("; ")}</span>}
    </div>
  );
}

// Shown once above a day that has reconstructed games.
function ReconNote({ rows }) {
  if (!rows.some((g) => g.r === "reconstructed")) return null;
  return (
    <p className="gl-recon">
      <Src kind="backtest" lead />
      Not predicted before tip-off: the prediction loop ran out of memory. Computed on 22 October from the history
      before these games, without that day's injury list or prices, and not counted in the record.
    </p>
  );
}

// The most recent game day with results, as it finished.
export function LastNight({ games }) {
  const done = games.filter((g) => g.hw === 0 || g.hw === 1);
  if (!done.length) return null;
  const day = done.reduce((m, g) => (g.d > m ? g.d : m), done[0].d);
  const rows = done.filter((g) => g.d === day);
  const counted = rows.filter((g) => g.r !== "reconstructed" && g.r !== "early");
  const right = (k) => counted.filter((g) => g[k] != null && isHit(g, k)).length;
  return (
    <div className="gl">
      <p className="gl-legend">
        {usDay(day)}, US date.{" "}
        {counted.length > 0
          ? `Main ${right("pm")} of ${counted.length} right, Shadow ${right("ps")} of ${counted.filter((g) => g.ps != null).length}` +
            (marketRight(counted).of ? `, Pinnacle ${marketRight(counted).right} of ${marketRight(counted).of}.` : ".")
          : "None of these games is in the record."}
      </p>
      <section className="gl-day">
        <ReconNote rows={rows} />
        {rows.map((g) => (
          <PlayedRow key={g.d + g.h} g={g} />
        ))}
      </section>
    </div>
  );
}

// Every played game, newest first, by day: score, both picks with right or wrong, the price, and who was ruled out.
export function GameLog({ games, perPage = 7 }) {
  const [team, setTeam] = useState("");
  const [disagree, setDisagree] = useState(false);
  const [days, setDays] = useState(perPage);
  const teams = useMemo(() => [...new Set(games.flatMap((g) => [g.h, g.a]))].sort(), [games]);
  const rows = games
    .filter((g) => g.hw === 0 || g.hw === 1)
    .filter((g) => !team || g.h === team || g.a === team)
    .filter((g) => !disagree || (g.pm != null && g.ps != null && (g.pm >= 0.5) !== (g.ps >= 0.5)))
    .slice()
    .reverse();
  const groups = groupBy(rows, (g) => g.d);
  // Games outside the record (reconstructed, or only the early prediction) are listed but not counted.
  const counted = rows.filter((g) => g.r !== "reconstructed" && g.r !== "early");
  const right = (k) => counted.filter((g) => g[k] != null && isHit(g, k)).length;
  const of = (k) => counted.filter((g) => g[k] != null).length;
  const outside = rows.length - counted.length;

  return (
    <div className="gl">
      <div className="gl-controls">
        <label>
          <span>Team</span>
          <select value={team} onChange={(e) => setTeam(e.target.value)}>
            <option value="">All teams</option>
            {teams.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="gl-check">
          <input type="checkbox" checked={disagree} onChange={(e) => setDisagree(e.target.checked)} />
          Only games where the models disagreed
        </label>
        {rows.length > 0 && (
          <p className="gl-count">
            {MODELS.pm.name} {right("pm")} of {of("pm")} right, {MODELS.ps.name} {right("ps")} of {of("ps")}
            {marketRight(counted).of > 0 && `, Pinnacle ${marketRight(counted).right} of ${marketRight(counted).of}`}
            {outside > 0 && `, plus ${outside} ${outside === 1 ? "game" : "games"} listed but not in the record`}
          </p>
        )}
      </div>
      {!rows.length && <p className="note">No played games match.</p>}
      {groups.slice(0, days).map((day) => (
        <section key={day.key} className="gl-day">
          <h4>{usDay(day.key)}</h4>
          <ReconNote rows={day.rows} />
          {day.rows.map((g) => (
            <PlayedRow key={g.d + g.h} g={g} />
          ))}
        </section>
      ))}
      {groups.length > days && (
        <button type="button" className="btn quiet gl-more" onClick={() => setDays(days + perPage)}>
          Show {Math.min(perPage, groups.length - days)} more days
        </button>
      )}
    </div>
  );
}
