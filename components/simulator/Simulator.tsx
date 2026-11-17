"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import styles from "./Simulator.module.css";
import {
  applyEffects,
  badges,
  beatsOf,
  blockedReason,
  canStart,
  capacity,
  deckFor,
  drawEntscheidung,
  drawEvent,
  ablehnen,
  annehmen,
  arr,
  drawAngebot,
  entscheiden,
  erloes,
  erfolge,
  eventDue,
  frei,
  finishTactic,
  fluss,
  fmtEuro,
  fmtEuroExakt,
  forcedEnding,
  initialState,
  meterViews,
  MARKT_VIELFACHES,
  monateOhneUmsatz,
  reifegrad,
  rivalMove,
  runwayFill,
  saldo,
  startTactic,
  tickBoard,
  uhrMonate,
  woranSitzt,
  ROLLE_KURZ,
  ROLLE_LABEL,
  type Begriff,
  type Effects,
  type Angebot,
  type Entscheidung,
  type GameState,
  type Person,
  type Running,
  type Tactic,
  type Weg,
} from "@/lib/simulator";
import {
  ENDING_BY_ID,
  ANGEBOTE,
  ENTSCHEIDUNGEN,
  ERFOLGE,
  EVENTS,
  INTRO,
  MILESTONES,
  MILESTONE_BY_ID,
  ONBOARDING,
  RIVAL_STEPS,
  TACTICS,
  pickEnding,
} from "@/lib/simulator-scenes";

/** Ein Spielmonat in Echtzeit. Die Uhr läuft, während du die Liste
    liest — das ist der Druck. Elf Sekunden, weil die Liste kurz ist. */
const MS_PER_MONTH = 11_000;

/* Der Zeiger dreht genau eine Runde pro Spielmonat. Die Uhr muss sich
   bewegen, während man liest — eine Zahl, die alle elf Sekunden
   umspringt, sieht nicht aus wie Zeitdruck. */
const TAKT = { "--monat": `${MS_PER_MONTH}ms` } as React.CSSProperties;

type Card = {
  /** Eindeutig pro Vorkommnis. Dieselbe Karte kommt damit nie zweimal. */
  key: string;
  kind: "ergebnis" | "ereignis" | "phase" | "rivale" | "erfolg";
  kicker: string;
  title?: string;
  image?: string;
  beats: string[];
  summary?: Effects;
};

type Phase = "titel" | "onboarding" | "spiel" | "ende";

const GROUPS = ["Produkt", "Vertrieb", "Team", "Geld"];

/* Jede Gruppe hat ihr eigenes Bild, sonst sieht die Detailkarte aus
   wie die Phasenkarte davor und man hält sie für dieselbe Karte. */
const GRUPPENBILD: Record<string, string> = {
  Produkt: "kitchen-night",
  Vertrieb: "first-customer",
  Team: "first-hire",
  Geld: "angel-cafe",
};

/** Was auf der Zeile steht: wer, wie lange, und was es kostet. */
function metaVon(t: Tactic, laeuft?: Running): string {
  if (laeuft) return `noch ${laeuft.left} ${laeuft.left === 1 ? "Monat" : "Monate"}`;
  const dauer = `${t.months} ${t.months === 1 ? "Monat" : "Monate"}`;
  const wer = t.braucht ? `${ROLLE_LABEL[t.braucht]} · ` : "";
  return t.cost ? `${wer}${dauer} · ${fmtEuro(t.cost)}` : `${wer}${dauer} · kostet kein Geld`;
}

/** Fachwörter, die auf der Karte stehen und sonst niemand erklärt. */
function Begriffe({ liste }: { liste?: Begriff[] }) {
  if (!liste?.length) return null;
  return (
    <div className={styles.begriffe}>
      {liste.map((b) => (
        <p key={b.wort}>
          <strong>{b.wort}:</strong> {b.erklaerung}
          {b.quelle && (
            <>
              {" "}
              <a href={b.quelle.href} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                {b.quelle.text} ↗
              </a>
            </>
          )}
        </p>
      ))}
    </div>
  );
}

export default function Simulator() {
  const [phase, setPhase] = useState<Phase>("titel");
  const [step, setStep] = useState(0);
  const [state, setState] = useState<GameState>(() => initialState(Date.now() % 1000));
  const [cards, setCards] = useState<Card[]>([]);
  const [beat, setBeat] = useState(0);
  const [detail, setDetail] = useState<Tactic | null>(null);
  const [wahl, setWahl] = useState<Entscheidung | null>(null);
  const [angebot, setAngebot] = useState<Angebot | null>(null);
  const [paused, setPaused] = useState(false);

  const card = cards[0] ?? null;
  const milestone = MILESTONE_BY_ID[state.milestoneId] ?? MILESTONES[0];
  const index = MILESTONES.findIndex((m) => m.id === milestone.id);
  const deck = useMemo(() => deckFor(state, milestone, TACTICS), [state, milestone]);
  const ending = state.endingId ? ENDING_BY_ID[state.endingId] : null;
  const running = phase === "spiel" && !paused && !card && !detail && !wahl && !angebot && !state.endingId;

  /* Jeder Kartenschlüssel kommt genau einmal durch — und das ist keine
     Vorsicht, sondern die Reparatur: `reactStrictMode` ruft jeden
     State-Updater zweimal auf, und im Updater stand ein `setCards`.
     Ergebnis war, dass man „Weiterspielen“ drückte und dieselbe Karte
     noch einmal las. Seitdem wird vor dem Updater gerechnet und hier
     angehängt. */
  const gezeigt = useRef<Set<string>>(new Set());
  const zeigen = useCallback((neue: Card[]) => {
    const frisch = neue.filter((c) => !gezeigt.current.has(c.key));
    if (!frisch.length) return;
    for (const c of frisch) gezeigt.current.add(c.key);
    setCards((cs) => [...cs, ...frisch]);
  }, []);

  const phasenKarte = useCallback((id: string): Card => {
    const m = MILESTONE_BY_ID[id];
    return {
      key: `phase:${id}`,
      kind: "phase",
      kicker: `Phase ${MILESTONES.findIndex((x) => x.id === id) + 1} von ${MILESTONES.length}`,
      title: m.title,
      image: m.image,
      beats: [m.blurb, `Ziel: ${m.gateLabel}.`],
    };
  }, []);

  /* Die Uhr. Der Intervall-Callback tut genau eine Sache: einen Monat
     weiterschalten. Alles, was daraus folgt, passiert im Effekt darunter. */
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setState((s) => tickBoard(s).state), MS_PER_MONTH);
    return () => window.clearInterval(id);
  }, [running]);

  /* Was fertig geworden ist: auflösen und erzählen. Gerechnet wird vor
     dem setState, nicht darin — ein Updater mit Seiteneffekt wird im
     Strict Mode zweimal ausgeführt. */
  useEffect(() => {
    if (!state.justDone.length) return;
    let next: GameState = { ...state, justDone: [] };
    const neue: Card[] = [];
    for (const id of state.justDone) {
      const t = TACTICS[id];
      if (!t) continue;
      next = finishTactic(next, t);
      neue.push({
        key: `ergebnis:${id}@${state.month}`,
        kind: "ergebnis",
        kicker: t.label,
        beats: [...beatsOf(t, next.stance)],
        summary: { ...t.effects, cash: (t.effects.cash ?? 0) - (t.cost ?? 0) || undefined },
      });
    }
    setState(next);
    zeigen(neue);
  }, [state, zeigen]);

  /* Erfolge: Übergänge, nicht Zustände. Deshalb der Vergleich mit dem
     vorigen Zustand statt einer Bedingung im Tick — die erste bezahlte
     Rechnung kann aus einer Maßnahme kommen, aus einem Ereignis oder
     aus einer Phase, und sie soll in allen drei Fällen gefeiert werden. */
  const vorher = useRef(state);
  useEffect(() => {
    const treffer = erfolge(vorher.current, state, ERFOLGE);
    vorher.current = state;
    if (!treffer.length) return;
    setState((s) => ({ ...s, gefeiert: [...s.gefeiert, ...treffer.map((e) => e.id)] }));
    zeigen(treffer.map((e) => ({ key: `erfolg:${e.id}`, kind: "erfolg" as const, kicker: "Geschafft", title: e.title, beats: [...e.beats] })));
  }, [state, zeigen]);

  /* Tor und Ende werden nach jeder Änderung geprüft, nicht nur wenn
     eine Maßnahme fertig wird. Vorher konnte ein Ereignis den zweiten
     Kunden bringen und das Brett blieb trotzdem in der alten Phase
     stehen, bis zufällig etwas anderes auslief. */
  useEffect(() => {
    if (phase !== "spiel" || state.endingId || state.justDone.length) return;
    const tot = forcedEnding(state);
    if (tot) {
      setState((s) => ({ ...s, endingId: tot }));
      return;
    }
    const m = MILESTONE_BY_ID[state.milestoneId];
    if (!m || !m.gate(state)) return;
    if (!m.next) {
      /* Am Ende der Kette: erst die letzte Entscheidung, dann das Ende.
         Vorher war das Spiel an dieser Stelle vorbei, obwohl das
         Kapitel eine Series A angekündigt hatte. */
      if (drawEntscheidung(state, ENTSCHEIDUNGEN)) return;
      setState((s) => ({ ...s, endingId: pickEnding(s) }));
      return;
    }
    const bei = MILESTONE_BY_ID[m.next].onEnter;
    const feuert = !!bei && (!bei.when || bei.when(state));
    setState((s) => ({ ...(feuert ? applyEffects(s, bei!.effects) : s), milestoneId: m.next! }));
    zeigen([
      phasenKarte(m.next),
      ...(feuert
        ? [
            {
              key: `enter:${m.next}`,
              kind: "ereignis" as const,
              kicker: bei!.kicker ?? "Montagmorgen",
              title: bei!.title,
              image: bei!.kicker === "Tarek" ? "mentor" : undefined,
              beats: [...bei!.beats],
              summary: Object.keys(bei!.effects).length ? bei!.effects : undefined,
            },
          ]
        : []),
    ]);
  }, [state, phase, zeigen, phasenKarte]);

  /* Haulway meldet sich selbst — kein Dauerbalken oben. */
  useEffect(() => {
    if (!running) return;
    const zug = rivalMove(state, RIVAL_STEPS);
    if (!zug) return;
    setState((s) => applyEffects({ ...s, rivalSeen: [...s.rivalSeen, zug.at] }, zug.effects));
    zeigen([
      { key: `rivale:${zug.at}`, kind: "rivale", kicker: "San Francisco", title: zug.label, image: "sf", beats: [...zug.beats], summary: zug.effects },
    ]);
    setBeat(0);
  }, [state, running, zeigen]);

  /* Entscheidungen haben Vorrang vor Ereignissen: eine Frage, die man
     beantworten muss, ist wichtiger als ein Zufall, der einem zustößt. */
  useEffect(() => {
    if (!running || wahl) return;
    const e = drawEntscheidung(state, ENTSCHEIDUNGEN);
    if (e) setWahl(e);
  }, [state, running, wahl]);

  useEffect(() => {
    if (!running || !eventDue(state)) return;
    if (drawEntscheidung(state, ENTSCHEIDUNGEN)) return;
    const e = drawEvent(state, EVENTS);
    if (!e) return;
    setState((s) => applyEffects({ ...s, drawn: [...s.drawn, e.id], lastEvent: s.month }, e.effects));
    zeigen([{ key: `ereignis:${e.id}`, kind: "ereignis", kicker: "Dazwischen", title: e.title, beats: [...e.beats], summary: e.effects }]);
    setBeat(0);
  }, [state, running, zeigen]);


  /* Ein Angebot hat Vorrang vor allem: es ist das einzige Ereignis im
     Spiel, das die Partie beenden kann, und es hat eine Frist. */
  useEffect(() => {
    if (!running || angebot) return;
    const a = drawAngebot(state, ANGEBOTE);
    if (a) setAngebot(a);
  }, [state, running, angebot]);

  const starten = (t: Tactic) => {
    setDetail(null);
    setState((s) => startTactic(s, t));
  };

  /* Annehmen beendet die Partie zu diesem Preis — welches Ende es
     wird, entscheidet nicht der Käufer, sondern was ankommt. */
  const verkaufen = (a: Angebot, preis: number) => {
    setAngebot(null);
    setState((s) => annehmen(s, a, preis));
  };

  const absagen = (a: Angebot) => {
    setAngebot(null);
    setState((s) => ablehnen(s, a));
    zeigen([
      { key: `absage:${a.id}`, kind: "ereignis", kicker: a.kaeufer, title: "Ihr habt abgelehnt", beats: [...a.absage], summary: a.absageEffects },
    ]);
    setBeat(0);
  };

  /* Einen Weg nehmen. Die Folge steht auf einer Karte wie jede andere,
     damit eine Entscheidung sich nicht beiläufiger anfühlt als eine
     Maßnahme, die zwei Monate gelaufen ist. */
  const nehmen = (e: Entscheidung, w: Weg) => {
    setWahl(null);
    setState((s) => entscheiden(s, e, w));
    zeigen([
      { key: `wahl:${e.id}`, kind: "ergebnis", kicker: e.title, title: w.label, beats: [...w.beats], summary: w.effects },
    ]);
    setBeat(0);
  };

  const weiter = () => {
    if (!card) return;
    if (beat + 1 < card.beats.length) {
      setBeat(beat + 1);
      return;
    }
    setCards((cs) => cs.slice(1));
    setBeat(0);
  };

  useEffect(() => {
    if (state.endingId && !card) setPhase("ende");
  }, [state.endingId, card]);

  const neustart = () => {
    gezeigt.current = new Set();
    setState(initialState(Math.floor(Math.random() * 1000)));
    setCards([]);
    setBeat(0);
    setStep(0);
    setDetail(null);
    setWahl(null);
    setAngebot(null);
    setPaused(false);
    setPhase("titel");
  };

  /* ── Titel ── */
  if (phase === "titel") {
    return (
      <div className={styles.app}>
        <div className={styles.sheet}>
          <Bild src="kitchen-night" alt="Lena und Jonas" className={styles.titelBild} />
          <div className={styles.sheetBody}>
            <div className={styles.who}>{INTRO.who}</div>
            <h1>Jede vierte Rückfahrt ist leer</h1>
            {INTRO.lines.map((l) => (
              <p key={l.slice(0, 16)}>{l}</p>
            ))}
            <button type="button" className={styles.primary} onClick={() => setPhase("onboarding")}>
              Los geht&apos;s
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ── Onboarding ── */
  if (phase === "onboarding") {
    const satz = ONBOARDING[step];
    const letzter = step === ONBOARDING.length - 1;
    return (
      <div className={styles.app} style={TAKT}>
        <div className={styles.blurred} aria-hidden="true">
          <Board
            state={state}
            milestone={milestone}
            index={index}
            deck={deck}
            paused
            tickt={false}
            onPause={() => {}}
            onPick={() => {}}
          />
        </div>
        {/* Tarek steht nicht mehr unten am Rand, sondern da, wo auch
            alle anderen Karten stehen: in der Mitte. */}
        <div className={styles.overlay}>
          <button
            type="button"
            className={styles.coachKarte}
            onClick={() => {
              if (!letzter) return setStep(step + 1);
              setCards([phasenKarte(MILESTONES[0].id)]);
              setBeat(0);
              setPhase("spiel");
            }}
          >
            <span className={styles.coachBild}>
              <Image src="/game/mentor.jpg" alt="Tarek" fill sizes="(max-width: 700px) 100vw, 460px" className={styles.coachImg} priority />
            </span>
            <span className={styles.coachBody}>
              <span className={styles.coachName}>Tarek Yilmaz · hat verkauft, berät jetzt</span>
              <span className={styles.bubble}>
                {satz.highlight ? (
                  <>
                    {satz.text.split(satz.highlight)[0]}
                    <em>{satz.highlight}</em>
                    {satz.text.split(satz.highlight)[1]}
                  </>
                ) : (
                  satz.text
                )}
              </span>
              <span className={styles.weiterBtn}>{letzter ? "Los geht's" : `Weiter · ${step + 1}/${ONBOARDING.length}`}</span>
            </span>
          </button>
        </div>
      </div>
    );
  }

  /* ── Ende ── */
  if (phase === "ende" && ending) {
    return (
      <div className={styles.app}>
        <div className={styles.sheet}>
          <Bild src={ending.image} alt={ending.title} className={styles.titelBild} />
          <div className={styles.sheetBody}>
            <div className={`${styles.tag} ${styles[ending.tone]}`}>
              {ending.tone === "win" ? "Gutes Ende" : ending.tone === "loss" ? "Hier ist Schluss" : "Dazwischen"}
            </div>
            <h2>{ending.title}</h2>
            <p>{ending.text}</p>
            {ending.payout && <p className={styles.payout}>{ending.payout(state)}</p>}
            <button type="button" className={styles.primary} onClick={neustart}>
              Nochmal, anders
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ── Brett ── */
  return (
    <div className={styles.app} style={TAKT}>
      <Board
        state={state}
        milestone={milestone}
        index={index}
        deck={deck}
        paused={paused}
        tickt={running}
        onPause={() => setPaused((p) => !p)}
        onPick={(t) => setDetail(t)}
      />

      {detail && (
        <div className={styles.overlay}>
          <div className={styles.detail}>
            <Bild src={GRUPPENBILD[detail.group] ?? milestone.image} alt="" className={styles.detailBild} />
            <div className={styles.detailBody}>
              <h3>{detail.label}</h3>
              <p>{detail.flavour}</p>
              <div className={styles.detailMeta}>
                {detail.braucht && <span className={styles.wer}>{ROLLE_LABEL[detail.braucht]}</span>}
                <span className={styles.dauer}>
                  {detail.months} {detail.months === 1 ? "Monat" : "Monate"}
                </span>
                {detail.cost ? (
                  <span className={styles.kosten}>{fmtEuro(detail.cost)}</span>
                ) : (
                  <span className={styles.gratis}>Kostet kein Geld</span>
                )}
              </div>
              <Begriffe liste={detail.begriffe} />
              <ToolLink link={detail.link} />
              <Wirkung t={detail} />
              {/* Warum die Balken so stehen. Ohne das ist „Team −2“ eine
                  Zahl, die vom Himmel fällt. */}
              {detail.preis && <p className={styles.preis}>{detail.preis}</p>}
              <div className={styles.detailActions}>
                <button type="button" className={styles.ghost} onClick={() => setDetail(null)}>
                  Zurück
                </button>
                <button
                  type="button"
                  className={styles.primary}
                  disabled={!canStart(state, detail)}
                  onClick={() => starten(detail)}
                >
                  {canStart(state, detail) ? "Starten" : (blockedReason(state, detail) ?? "Geht nicht")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Das Angebot. Die große Zahl steht oben, die Rechnung daneben —
          beides auf derselben Karte, damit man es sehen kann. */}
      {angebot && !card && <Kaufangebot a={angebot} state={state} onJa={verkaufen} onNein={absagen} />}

      {wahl && !card && (
        <div className={styles.overlay}>
          <div className={styles.detail}>
            <div className={styles.detailBody}>
              <div className={`${styles.kicker} ${wahl.art === "streit" ? styles.kickerEvent : ""}`}>{wahl.kicker}</div>
              <h3>{wahl.title}</h3>
              {wahl.beats.map((b) => (
                <p key={b.slice(0, 20)}>{b}</p>
              ))}
              <Begriffe liste={wahl.begriffe} />
              <ToolLink link={wahl.link} />

              {/* Bei der Frage nach fremdem Geld steht daneben, was davon
                  heute schon stimmt. „Sind wir bereit“ ist in Wahrheit
                  fünf Fragen, und die beantwortet man nicht im Gefühl. */}
              {wahl.reife && (
                <div className={styles.reife}>
                  <strong>Was Oltmanns sehen wird</strong>
                  {reifegrad(state).map((p) => (
                    <span key={p.label} className={p.ok ? styles.reifeJa : styles.reifeNein}>
                      <i aria-hidden="true">{p.ok ? "✓" : "–"}</i>
                      {p.label}
                    </span>
                  ))}
                </div>
              )}

              {/* Was ein Weg kostet, steht drauf — und wenn das Geld
                  dafür nicht reicht, ist er zu. In jeder Frage gibt es
                  mindestens einen Weg, der nichts kostet. */}
              <div className={styles.wege}>
                {wahl.wege.map((w) => {
                  const preis = w.effects.cash ?? 0;
                  const zuTeuer = preis < 0 && state.cash + preis <= 0;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      className={styles.wegBtn}
                      disabled={zuTeuer}
                      onClick={() => nehmen(wahl, w)}
                    >
                      <strong>
                        {w.label}
                        {preis < 0 && <em className={styles.wegPreis}>−{fmtEuro(Math.abs(preis))}</em>}
                      </strong>
                      <span>{zuTeuer ? "Dafür reicht das Geld nicht." : w.hint}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {card && (
        <div className={styles.overlay}>
          <div className={styles.karte} onClick={weiter} role="presentation">
            {card.image && (
              <Bild src={card.image} alt="" className={card.image === "mentor" ? styles.karteBildMentor : styles.karteBild} />
            )}
            <div className={styles.karteBody}>
              <div
                className={`${styles.kicker} ${card.kind === "ereignis" ? styles.kickerEvent : ""} ${
                  card.kind === "rivale" ? styles.kickerRival : ""
                } ${card.kind === "erfolg" ? styles.kickerGut : ""}`}
              >
                {card.kicker}
              </div>
              {card.title && <h3>{card.title}</h3>}
              <p>{card.beats[beat]}</p>
              {beat === card.beats.length - 1 && card.summary && (
                <div className={styles.badges}>
                  {badges(card.summary).map((b) => (
                    <span key={b.label} className={`${styles.badge} ${b.up ? styles.up : styles.down}`}>
                      {b.label}
                    </span>
                  ))}
                </div>
              )}
              <button
                type="button"
                className={styles.weiterBtn}
                onClick={(e) => {
                  e.stopPropagation();
                  weiter();
                }}
              >
                {beat + 1 < card.beats.length ? "Weiter" : "Weiterspielen"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Das Brett: links die Anzeigen, rechts die Liste ─────────── */

function Board({
  state,
  milestone,
  index,
  deck,
  paused,
  tickt,
  onPause,
  onPick,
}: {
  state: GameState;
  milestone: (typeof MILESTONES)[number];
  index: number;
  deck: Tactic[];
  paused: boolean;
  tickt: boolean;
  onPause: () => void;
  onPick: (t: Tactic) => void;
}) {
  const { monate, gedeckelt } = uhrMonate(state);
  const knapp = !gedeckelt && monate <= 6;
  const gruppen = GROUPS.map((g) => ({ name: g, karten: deck.filter((t) => t.group === g) })).filter((g) => g.karten.length);

  return (
    <div className={styles.board}>
      <div className={styles.phases}>
        {MILESTONES.map((m, i) => (
          <span key={m.id} className={`${styles.phaseBar} ${i < index ? styles.phaseDone : ""} ${i === index ? styles.phaseNow : ""}`}>
            <em>{i === index ? m.title : ""}</em>
          </span>
        ))}
      </div>

      <div className={styles.boardMain}>
        <aside className={styles.rail}>
          <Uhr monate={monate} gedeckelt={gedeckelt} fill={runwayFill(state)} knapp={knapp} tickt={tickt} />
          <Geld state={state} />
          <Mannschaft state={state} />

          <div className={styles.stats}>
            {meterViews(state).map((v) => (
              <Stat key={v.key} view={v} />
            ))}
          </div>

          <button type="button" className={styles.pause} onClick={onPause} aria-label={paused ? "Weiter" : "Pause"}>
            {paused ? "▶" : "❚❚"}
          </button>
        </aside>

        <div className={styles.list}>
          <div className={styles.listHead}>
            <strong>{milestone.gateLabel}</strong>
            <span>
              {frei(state).length
                ? `Frei: ${frei(state)
                    .map((p) => p.name)
                    .join(", ")}`
                : "Alle beschäftigt — erst muss etwas fertig werden"}
            </span>
          </div>

          {gruppen.map((g) => (
            <div key={g.name} className={styles.group}>
              <div className={styles.groupName}>{g.name}</div>
              {g.karten.map((t) => {
                const laeuft = state.running.find((r) => r.id === t.id);
                /* Wiederholbare Karten sind nie erledigt — sonst stehen sie
                   abgehakt und deaktiviert da, während Leute frei sind. */
                const fertig = !t.repeatable && state.used.includes(t.id) && !laeuft;
                const gesperrt = !laeuft && !fertig && !canStart(state, t);
                return (
                  <button
                    key={t.id}
                    type="button"
                    className={`${styles.item} ${fertig ? styles.itemDone : ""} ${gesperrt ? styles.itemLocked : ""}`}
                    onClick={() => !fertig && onPick(t)}
                    disabled={fertig}
                  >
                    <Ring laeuft={laeuft} fertig={fertig} />
                    <span className={styles.itemText}>
                      <span className={styles.itemLabel}>{t.label}</span>
                      <span className={styles.itemMeta}>
                        {gesperrt ? (blockedReason(state, t) ?? metaVon(t)) : metaVon(t, laeuft)}
                      </span>
                    </span>
                    {laeuft && <span className={styles.itemLeft}>läuft</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Die große Uhr.
 *
 * Der Ring zeigt, wie viel Luft noch da ist, der Zeiger dreht sich in
 * Echtzeit, damit sichtbar Zeit vergeht, und in der Mitte steht, wie
 * viele Monate das Geld noch reicht. Was das Geld selbst tut, steht
 * darunter — siehe `Geld`.
 */
function Uhr({
  monate,
  gedeckelt,
  fill,
  knapp,
  tickt,
}: {
  monate: number;
  gedeckelt: boolean;
  fill: number;
  knapp: boolean;
  tickt: boolean;
}) {
  const UMFANG = 2 * Math.PI * 42;
  const anteil = Math.max(0, Math.min(1, fill));
  const striche = Array.from({ length: 12 }, (_, i) => {
    const w = (i * Math.PI) / 6;
    return { x1: 50 + 35 * Math.sin(w), y1: 50 - 35 * Math.cos(w), x2: 50 + 39 * Math.sin(w), y2: 50 - 39 * Math.cos(w) };
  });
  return (
    <div className={styles.uhr}>
      <div className={`${styles.zifferblatt} ${tickt ? "" : styles.uhrStop}`}>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="42" className={styles.uhrBahn} />
          <circle
            cx="50"
            cy="50"
            r="42"
            className={`${styles.uhrArc} ${gedeckelt ? styles.uhrGut : knapp ? styles.uhrKnapp : ""}`}
            strokeDasharray={UMFANG}
            strokeDashoffset={UMFANG * (1 - anteil)}
          />
          {striche.map((st, i) => (
            <line key={i} {...st} className={styles.strich} />
          ))}
          <g className={styles.zeiger}>
            <line x1="50" y1="50" x2="50" y2="17" />
            <circle cx="50" cy="50" r="3.2" />
          </g>
        </svg>
        <span className={styles.uhrText}>
          <span className={`${styles.clock} ${knapp ? styles.clockLow : ""}`}>
            {monate}
            {gedeckelt && <em>+</em>}
          </span>
          <span className={styles.clockUnit}>
            Monate
            <br />
            Geld
          </span>
        </span>
      </div>
    </div>
  );
}

/**
 * Das Geld.
 *
 * Zwei Balken auf derselben Skala: rot, was rausgeht, grün, was
 * reinkommt. Erst wenn Grün länger ist als Rot, trägt sich der Monat —
 * das ist eine Sache von einem Blick und nicht von Kopfrechnen. Unter
 * Rot steht, wofür: wohnen, Gehälter, Kunden, Rest. Vorher stand da
 * eine Zahl, die kleiner wurde, und niemand wusste, warum.
 *
 * Der Betrag springt am Monatsersten, er läuft nicht durch. Geld geht
 * in Monatsmieten und Gehaltsläufen weg, nicht sekundenweise, und eine
 * Zahl, die unablässig herunterzählt, ist Druck ohne Information.
 */
function Geld({ state }: { state: GameState }) {
  const { leben, gehaelter, betreuung, sonstiges, raus, rein } = fluss(state);
  const saldoWert = saldo(state);
  const waechst = saldoWert >= 0;
  const skala = Math.max(raus, rein, 1);

  const posten = [
    { k: "Leben", v: leben },
    { k: "Gehälter", v: gehaelter },
    { k: "Kunden betreuen", v: betreuung },
    { k: "Server & Büro", v: sonstiges },
  ].filter((x) => x.v > 0);

  return (
    <div className={styles.geld}>
      <div className={styles.geldKopf}>
        <span className={styles.geldLabel}>Konto</span>
        <span className={styles.geldMonat}>Monat {state.month}</span>
      </div>
      {/* Der Schlüssel am Monat: die Zahl blinkt einmal auf, wenn sie springt. */}
      <strong key={state.month} className={styles.geldZahl}>
        {fmtEuroExakt(state.cash)}
      </strong>

      <div className={styles.balken}>
        <span className={styles.balkenKopf}>
          <i>Raus</i>
          <b>{fmtEuro(raus)}</b>
        </span>
        <span className={styles.balkenBahn}>
          <i className={styles.balkenRaus} style={{ width: `${(raus / skala) * 100}%` }} />
        </span>
        <span className={styles.posten}>{posten.map((x) => `${x.k} ${fmtEuro(x.v)}`).join(" · ")}</span>

        <span className={styles.balkenKopf}>
          <i>Rein</i>
          <b>{rein > 0 ? fmtEuro(rein) : "noch nichts"}</b>
        </span>
        <span className={styles.balkenBahn}>
          <i className={styles.balkenRein} style={{ width: `${(rein / skala) * 100}%` }} />
        </span>
      </div>

      <div className={`${styles.saldo} ${waechst ? styles.saldoAuf : styles.saldoAb}`}>
        <strong>
          {waechst ? "+" : "−"}
          {fmtEuro(Math.abs(saldoWert))} im Monat
        </strong>
        <span>{waechst ? "mehr rein als raus" : "jeden Monat weniger"}</span>
      </div>

      {/* Die ehrlichere Zahl, sobald Umsatz da ist: der kann morgen weg
          sein, die Gehälter nicht. */}
      {rein > 0 && (
        <div className={styles.ohneUmsatz}>
          Ohne Umsatz reicht das Geld {monateOhneUmsatz(state)} {monateOhneUmsatz(state) === 1 ? "Monat" : "Monate"}.
        </div>
      )}
    </div>
  );
}

/**
 * Wer an Bord ist.
 *
 * „2 Köpfe“ stand vorher als Fußnote unter der Stimmung, und ab der
 * dritten Einstellung wusste niemand mehr, wer eigentlich da ist und
 * woran sitzt. Eine Firma ist aber genau das: Namen mit einem Fach.
 * Hier steht, wer gerade gebunden ist und wie lange noch — das ist
 * dieselbe Information wie „Kein Kopf frei“, nur als Antwort auf die
 * Frage, die man wirklich hat.
 */
function Mannschaft({ state }: { state: GameState }) {
  const kosten = fluss(state).gehaelter;
  return (
    <div className={styles.team}>
      <div className={styles.teamKopf}>
        <span className={styles.geldLabel}>Team</span>
        <span className={styles.geldMonat}>
          {state.leute.length} {kosten > 0 ? `· ${fmtEuro(kosten)}/Monat` : "· ohne Gehalt"}
        </span>
      </div>
      {state.leute.map((p) => {
        const laeuft = woranSitzt(state, p);
        const was = laeuft ? TACTICS[laeuft.id]?.label : null;
        return (
          <div key={p.id} className={`${styles.kopf} ${laeuft ? styles.kopfBusy : ""}`}>
            <span className={`${styles.avatar} ${styles[p.rolle]}`} aria-hidden="true">
              {p.name.slice(0, 1)}
            </span>
            <span className={styles.kopfText}>
              <strong>
                {p.name}
                {p.gruender && <em> · Gründung</em>}
              </strong>
              <span>{laeuft ? `${was} · noch ${laeuft.left}` : `${ROLLE_KURZ[p.rolle]} · frei`}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}


/** Ein Verweis aus dem Spiel auf das Werkzeug, das die Sache ausrechnet. */
function ToolLink({ link }: { link?: { text: string; href: string } }) {
  if (!link) return null;
  return (
    <a
      className={styles.toolLink}
      href={link.href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
    >
      {link.text} ↗
    </a>
  );
}

/**
 * Das Übernahmeangebot.
 *
 * Oben die große Zahl, weil die zuerst wirkt. Direkt darunter, was sie
 * im Verhältnis zum Jahresumsatz bedeutet, und rechts die Abrechnung:
 * was vorweg an Investoren geht und was bei euch ankommt. Alles, was
 * man zum Durchschauen braucht, steht auf derselben Karte — und beim
 * ersten Angebot reicht das trotzdem nicht, wenn man nur die Million
 * liest.
 */
function Kaufangebot({
  a,
  state,
  onJa,
  onNein,
}: {
  a: Angebot;
  state: GameState;
  onJa: (a: Angebot, preis: number) => void;
  onNein: (a: Angebot) => void;
}) {
  const preis = a.preis(state);
  const bar = a.bar ?? 1;
  /* Nur was am Tag der Unterschrift fließt, ist der Preis. */
  const erloest = Math.round(preis * bar);
  const ab = erloes(erloest, state);
  const jahr = arr(state);
  /* Das Vielfache taugt erst als Maßstab, wenn es einen nennenswerten
     Jahresumsatz gibt. Bei 28k Umsatz ist jedes Angebot ein hohes
     Vielfaches — die Zahl würde für die Falle werben statt gegen. */
  const vf = jahr >= 100_000 ? preis / jahr : null;

  return (
    <div className={styles.overlay}>
      <div className={styles.detail}>
        <div className={styles.detailBody}>
          <div className={`${styles.kicker} ${styles.kickerKauf}`}>
            {a.kicker} · {a.kaeufer}
          </div>

          <div className={styles.angebotKopf}>
            <strong className={styles.angebotPreis}>{fmtEuroExakt(preis)}</strong>
            <span className={styles.angebotVielfaches}>
              {bar < 1
                ? `davon ${fmtEuroExakt(erloest)} bei Unterschrift — der Rest hängt an Bedingungen`
                : "vollständig bei Vollzug zahlbar"}
              {vf
                ? ` · das ${vf.toFixed(1)}-fache eures Jahresumsatzes${vf < MARKT_VIELFACHES ? `, üblich ist das ${MARKT_VIELFACHES}-fache` : ""}`
                : ""}
            </span>
          </div>

          {a.beats.map((b) => (
            <p key={b.slice(0, 20)}>{b}</p>
          ))}
          <p className={styles.warum}>{a.warum}</p>

          <ul className={styles.bedingungen}>
            {a.bedingungen.map((b) => (
              <li key={b.slice(0, 24)}>{b}</li>
            ))}
          </ul>

          {/* Die Rechnung, die sonst erst nach der Unterschrift kommt. */}
          <div className={styles.abrechnung}>
            <span className={styles.abrechnungKopf}>Was bei euch ankommt</span>
            <dl>
              <div>
                <dt>Im Angebot</dt>
                <dd>{fmtEuroExakt(preis)}</dd>
              </div>
              {bar < 1 && (
                <div>
                  <dt>Davon bar bei Unterschrift</dt>
                  <dd>{fmtEuroExakt(erloest)}</dd>
                </div>
              )}
              {ab.praeferenz > 0 && (
                <div>
                  <dt>Investoren vorweg</dt>
                  <dd className={styles.abzug}>− {fmtEuroExakt(ab.praeferenz)}</dd>
                </div>
              )}
              {ab.investorenRest > 0 && (
                <div>
                  <dt>Investoren am Rest</dt>
                  <dd className={styles.abzug}>− {fmtEuroExakt(ab.investorenRest)}</dd>
                </div>
              )}
              <div className={styles.abrechnungSumme}>
                <dt>Für euch beide</dt>
                <dd>{fmtEuroExakt(ab.gruender)}</dd>
              </div>
            </dl>
            {ab.warnung && <p className={styles.abrechnungWarnung}>{ab.warnung}</p>}
          </div>

          <div className={styles.tarek}>
            <span>Tarek</span>
            <p>{a.tarek}</p>
          </div>

          <ToolLink link={a.link} />

          <div className={styles.detailActions}>
            <button type="button" className={styles.ghost} onClick={() => onNein(a)}>
              Ablehnen
            </button>
            <button type="button" className={styles.primary} onClick={() => onJa(a, preis)}>
              Annehmen und verkaufen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Der Kreis links neben jeder Maßnahme: leer, laufend, erledigt. */
function Ring({ laeuft, fertig }: { laeuft?: { left: number; total: number }; fertig: boolean }) {
  const UMFANG = 2 * Math.PI * 15;
  const anteil = laeuft ? Math.max(0, Math.min(1, 1 - laeuft.left / laeuft.total)) : 0;
  return (
    <span className={`${styles.ring} ${fertig ? styles.ringDone : ""} ${laeuft ? styles.ringRun : ""}`}>
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r="15" className={styles.ringBahn} />
        {laeuft && (
          <circle
            cx="18"
            cy="18"
            r="15"
            className={styles.ringFill}
            strokeDasharray={UMFANG}
            strokeDashoffset={UMFANG * (1 - anteil)}
          />
        )}
      </svg>
      {fertig && <span className={styles.check}>✓</span>}
      {laeuft && <span className={styles.ringZahl}>{laeuft.left}</span>}
    </span>
  );
}

function Stat({ view }: { view: ReturnType<typeof meterViews>[number] }) {
  return (
    <div className={styles.stat}>
      <span className={styles.statLabel}>{view.label}</span>
      <strong className={`${styles.statValue} ${styles[view.tone]}`}>{view.value}</strong>
      {view.punkte !== undefined && (
        <span className={styles.punkteReihe} aria-hidden="true">
          {[1, 2, 3, 4, 5].map((i) => (
            <i key={i} className={i <= (view.punkte ?? 0) ? styles.punktAn : ""} />
          ))}
        </span>
      )}
      {view.note && <span className={styles.statNote}>{view.note}</span>}
    </div>
  );
}

/**
 * Wirkung als Balken — getrennt nach dem, was sie bringt, und dem, was
 * sie kostet.
 *
 * Vorher war beides derselbe gefüllte Balken: „Team 3/5“ stand auf
 * einer Karte, die hinterher neun Punkte Stimmung abzog, und „Geld
 * 4/5“ bedeutete beim Stipendium Einnahme und bei einer Einstellung
 * Gehalt. Wer das einmal gemerkt hat, glaubt den Balken nicht mehr.
 */
function Wirkung({ t }: { t: Tactic }) {
  const labels: Record<string, string> = {
    produkt: "Produkt",
    umsatz: "Umsatz",
    geld: "Geld",
    team: "Stimmung",
    investoren: "Investoren",
  };
  const eintraege = Object.entries(t.impact) as [string, number][];
  if (!eintraege.length) return null;
  const bringt = eintraege.filter(([, n]) => n > 0);
  const kostet = eintraege.filter(([, n]) => n < 0);

  const zeile = (k: string, n: number, minus: boolean) => (
    <div key={k} className={styles.wirkungZeile}>
      <span>{labels[k] ?? k}</span>
      <span className={`${styles.punkte} ${minus ? styles.punkteMinus : ""}`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <i key={i} className={i <= Math.abs(n) ? styles.punktAn : ""} />
        ))}
      </span>
    </div>
  );

  return (
    <div className={styles.wirkung}>
      {bringt.length > 0 && (
        <>
          <div className={styles.wirkungKopf}>Bringt</div>
          {bringt.map(([k, n]) => zeile(k, n, false))}
        </>
      )}
      {kostet.length > 0 && (
        <>
          <div className={`${styles.wirkungKopf} ${styles.wirkungKopfMinus}`}>Kostet</div>
          {kostet.map(([k, n]) => zeile(k, n, true))}
        </>
      )}
    </div>
  );
}

function Bild({ src, alt, className }: { src: string; alt: string; className: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <div className={className} />;
  return (
    <div className={className}>
      <Image src={`/game/${src}.jpg`} alt={alt} fill sizes="(max-width: 700px) 100vw, 620px" className={styles.bildImg} onError={() => setFailed(true)} priority />
    </div>
  );
}
