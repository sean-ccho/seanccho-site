import type { Metadata } from "next";
import { AccountTabs } from "@/components/AccountTabs";
import { EquityChart } from "@/components/EquityChart";
import { NoData } from "@/components/NoData";
import { TickerLink } from "@/components/TickerLink";
import { getDashboard } from "@/lib/dashboard";
import { fmtDate, pct, pp, tone, usd } from "@/lib/format";
import { sector, term, type Dict, type Lang } from "@/lib/i18n";
import { getT } from "@/lib/lang";
import { NO_INDEX } from "@/lib/siteUrl";
import type { Swing, SwingOrder } from "@/lib/types";
import { requireAdmin } from "@/lib/viewer";

// 관리자만 — 로그인 쿠키를 보므로 매번 그린다 (다른 사람에게 캐시된 화면이 가지 않게)
export const dynamic = "force-dynamic";

// 내계좌 › PT-스윙 (2026-11-29) — 연구 SW1 '느린 PT-1' 을 앞으로 실제 기록으로 확인하는 2달 스윙 페이퍼 계좌.
// 데이터: Project_1 dashboard.json 의 swing (paper_trading/pt_swing.load_view). accounts 와 따로라 공개 '보유' 표시에 안 섞인다.

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.swing.metaTitle, robots: NO_INDEX };
}

/** '만기(+3.1%)' → '만기' (영어 화면은 Matured). */
function reasonText(raw: string | null, t: Dict): string {
  const key = (raw ?? "").split("(")[0].trim();
  return t.swing.reasons[key] ?? key;
}

function orderLine(o: SwingOrder, s: Swing, t: Dict, lang: Lang): string {
  if (o.side === "SELL") {
    const p = s.positions.find((x) => x.ticker === o.ticker);
    return p ? t.swing.sellWhy(fmtDate(p.entry_date, lang), pct(p.return)) : reasonText(o.reason, t);
  }
  return t.swing.buyWhy(o.score != null ? o.score.toFixed(3) : "—", term(lang, o.strategy) || "—", usd(o.signal_close));
}

function Orders({ s, t, lang }: { s: Swing; t: Dict; lang: Lang }) {
  const run = s.last_run;
  const filled = [
    ...(run?.buys ?? []).map((b) => `${t.swing.buy} ${b.ticker} ${b.shares ?? 0}${lang === "ko" ? "주" : " sh"} @ ${usd(b.entry_price)}`),
    ...(run?.sells ?? []).map((x) => `${t.swing.sell} ${x.ticker} @ ${usd(x.exit_price)} (${pct(x.return_pct)})`),
    ...(run?.cancelled ?? []).map((c) => `${t.swing.cancelled} ${c.ticker} — ${c.cancel_reason ?? ""}`),
    ...(run?.actions ?? []),
  ];
  const why = s.positions.length >= s.max_positions ? t.swing.full : run?.skip ?? (run?.pool === 0 ? t.swing.noPool : null);
  return (
    <section className="card" aria-labelledby="swing-orders">
      <h2 id="swing-orders" style={{ fontSize: 19 }}>{t.swing.ordersTitle}</h2>
      {run?.date && <p className="section-sub">{t.swing.ordersSub(fmtDate(run.date, lang))}</p>}
      {s.orders.length ? (
        <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
          {s.orders.map((o) => (
            <li key={o.side + o.ticker} style={{ margin: "4px 0" }}>
              <span className={o.side === "SELL" ? "down" : "up"} style={{ fontWeight: 600 }}>
                {o.side === "SELL" ? t.swing.sell : t.swing.buy}
              </span>{" "}
              <TickerLink ticker={o.ticker} /> <span className="small muted">{orderLine(o, s, t, lang)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted" style={{ margin: "4px 0 0" }}>{t.swing.noOrders(why ?? t.common.none)}</p>
      )}
      {filled.length > 0 && run?.date && (
        <p className="small" style={{ margin: "10px 0 0" }}>
          <b>{t.swing.filled(fmtDate(run.date, lang))}</b> · {filled.join(" · ")}
        </p>
      )}
    </section>
  );
}

export default async function SwingPage() {
  await requireAdmin("/quant/swing");
  const [data, { lang, t }] = await Promise.all([getDashboard(), getT()]);
  if (!data) return <NoData />;
  const s = data.swing ?? null;
  const T = t.swing;

  return (
    <main className="container container--wide page">
      <AccountTabs current="swing" t={t} />
      <div className="page-title">
        <h1>{T.title}</h1>
        <p>{T.sub(s?.max_positions ?? 5, s?.hold_bars ?? 42)}</p>
      </div>

      {!s ? (
        <section className="card">
          <p className="muted" style={{ margin: 0 }}>{T.empty}</p>
        </section>
      ) : (
        <>
          <section className="tiles" aria-label={t.today.summary}>
            <div className="card tile">
              <div className="tile__label">{T.acctValue}</div>
              <div className="tile__value">{usd(s.equity, 0)}</div>
              <div className="tile__sub">
                <span className={tone(s.return)}>{pct(s.return)}</span> ·{" "}
                {s.first_buy ? T.since(fmtDate(s.first_buy, lang)) : T.notStarted}
              </div>
            </div>
            <div className="card tile">
              <div className="tile__label">{t.today.spyIf}</div>
              <div className="tile__value">{s.spy_equity != null ? usd(s.spy_equity, 0) : "—"}</div>
              <div className="tile__sub">
                {s.spy_return != null ? (
                  <>
                    {pct(s.spy_return)} · {t.common.vsSpy}{" "}
                    <span className={tone(s.return != null ? s.return - s.spy_return : null)}>{pp(s.return, s.spy_return)}</span>
                  </>
                ) : "—"}
              </div>
            </div>
            <div className="card tile">
              <div className="tile__label">{T.holdings}</div>
              <div className="tile__value">
                {s.positions.length}
                <span className="muted" style={{ fontSize: 18, fontWeight: 500 }}> / {s.max_positions}</span>
              </div>
              <div className="tile__sub">{t.today.cash(usd(s.cash, 0))}</div>
            </div>
            <div className="card tile">
              <div className="tile__label">{T.closed}</div>
              <div className="tile__value">{t.common.count(s.trades.count)}</div>
              <div className="tile__sub">
                {s.trades.count
                  ? T.closedSub(pct(s.trades.win_rate, 0, false), pct(s.trades.beat_spy, 0, false), pct(s.trades.avg_return))
                  : T.noClosed(s.hold_bars)}
              </div>
            </div>
          </section>

          <Orders s={s} t={t} lang={lang} />

          {s.curve.length > 1 && (
            <section className="card" aria-labelledby="swing-equity">
              <h2 id="swing-equity" style={{ fontSize: 19 }}>{t.today.equityTitle}</h2>
              <p className="section-sub">{t.today.mdd(pct(s.mdd), pct(s.spy_mdd))}</p>
              <EquityChart curve={s.curve} initial={s.initial} name={`${t.nav.acctTabs.swing} $5,000`}
                short={t.nav.acctTabs.swing} />
            </section>
          )}

          <section className="card" aria-labelledby="swing-holdings">
            <h2 id="swing-holdings" style={{ fontSize: 19 }}>{T.holdTitle}</h2>
            <p className="section-sub">{T.holdSub}</p>
            {s.positions.length ? (
              <div className="table-wrap">
                <table className="data-table" style={{ minWidth: 760 }}>
                  <thead>
                    <tr>
                      <th scope="col">{t.common.ticker}</th>
                      <th scope="col">{T.colEntry}</th>
                      <th scope="col" className="r">{T.colEntryPrice}</th>
                      <th scope="col" className="r">{T.colPrice}</th>
                      <th scope="col" className="r">{T.colShares}</th>
                      <th scope="col" className="r">{T.colRet}</th>
                      <th scope="col" className="r">{T.colSpy}</th>
                      <th scope="col">{T.colLeft}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.positions.map((p) => (
                      <tr key={p.ticker + p.entry_date}>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <TickerLink ticker={p.ticker} />
                            {p.strategy && <span className="chip">{term(lang, p.strategy)}</span>}
                          </div>
                          <div className="cell-sub">{[p.company, sector(lang, p.sector)].filter(Boolean).join(" · ")}</div>
                        </td>
                        <td>{fmtDate(p.entry_date, lang)}</td>
                        <td className="r num">{usd(p.entry_price)}</td>
                        <td className="r num">{usd(p.price)}</td>
                        <td className="r num">{p.shares ?? "—"}</td>
                        <td className={`r num ${tone(p.return)}`}>{pct(p.return)}</td>
                        <td className={`r num ${tone(p.spy_return)}`}>{pct(p.spy_return)}</td>
                        <td className="small">{T.left(p.bars_left, fmtDate(p.exit_date, lang))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted" style={{ margin: 0 }}>{t.common.none}</p>
            )}
          </section>

          {s.closed.length > 0 && (
            <section className="card" aria-labelledby="swing-closed">
              <h2 id="swing-closed" style={{ fontSize: 19 }}>{T.closedTitle}</h2>
              <div className="table-wrap">
                <table className="data-table" style={{ minWidth: 720 }}>
                  <thead>
                    <tr>
                      <th scope="col">{t.common.ticker}</th>
                      <th scope="col">{T.colHeld}</th>
                      <th scope="col" className="r">{T.colRet}</th>
                      <th scope="col" className="r">{T.colSpy}</th>
                      <th scope="col" className="r">{T.colVsSpy}</th>
                      <th scope="col" className="r">{T.colPnl}</th>
                      <th scope="col">{T.colReason}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.closed.map((c) => (
                      <tr key={c.ticker + c.entry_date + c.exit_date}>
                        <td><TickerLink ticker={c.ticker} /></td>
                        <td className="small">{fmtDate(c.entry_date, lang)} → {fmtDate(c.exit_date, lang)}</td>
                        <td className={`r num ${tone(c.return)}`}>{pct(c.return)}</td>
                        <td className={`r num ${tone(c.spy_return)}`}>{pct(c.spy_return)}</td>
                        <td className={`r num ${tone(c.vs_spy)}`}>{c.vs_spy != null ? pp(c.vs_spy, 0) : "—"}</td>
                        <td className={`r num ${tone(c.pnl)}`}>{usd(c.pnl)}</td>
                        <td className="small">{reasonText(c.reason, t)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}

      <section className="card" aria-labelledby="swing-rules">
        <h2 id="swing-rules" style={{ fontSize: 19 }}>{T.rulesTitle}</h2>
        <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
          {T.rules.map((r) => (
            <li key={r} className="small" style={{ margin: "6px 0" }}>{r}</li>
          ))}
        </ul>
      </section>
    </main>
  );
}
