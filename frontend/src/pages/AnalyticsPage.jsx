import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { fetchAnalyticsOverview } from '../api/client.js';
import { formatCurrency } from '../utils/format.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
);

function formatDeltaBadge(delta, { invertGood = false } = {}) {
  if (!delta) return null;
  const pct = delta.percentChange;
  const amountNum = Number(delta.amount);
  if (pct === null) {
    return { text: 'New this month', tone: 'neutral' };
  }
  const sign = amountNum > 0 ? '+' : '';
  let tone = 'neutral';
  if (amountNum > 0) tone = invertGood ? 'bad' : 'good';
  if (amountNum < 0) tone = invertGood ? 'good' : 'bad';
  return {
    text: `${sign}${pct}% (${sign}${formatCurrency(delta.amount)})`,
    tone,
  };
}

export function AnalyticsPage() {
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAnalyticsOverview(selectedMonth);
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [selectedMonth]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const barChartData = useMemo(() => {
    if (!data?.trend) return null;
    return {
      labels: data.trend.map((m) => m.label),
      datasets: [
        {
          label: 'Income (ETB)',
          data: data.trend.map((m) => Number(m.income)),
          backgroundColor: '#16a34a',
          borderRadius: 6,
        },
        {
          label: 'Expenses (ETB)',
          data: data.trend.map((m) => Number(m.expense)),
          backgroundColor: '#d97757',
          borderRadius: 6,
        },
        {
          label: 'Savings Deposits (ETB)',
          data: data.trend.map((m) => Number(m.savings)),
          backgroundColor: '#153d32',
          borderRadius: 6,
        },
      ],
    };
  }, [data]);

  const doughnutData = useMemo(() => {
    if (!data?.categoryBreakdown?.length) return null;
    return {
      labels: data.categoryBreakdown.map((c) => c.categoryName),
      datasets: [
        {
          data: data.categoryBreakdown.map((c) => Number(c.currentAmount)),
          backgroundColor: data.categoryBreakdown.map((c) => c.color || '#64748b'),
          borderWidth: 1,
        },
      ],
    };
  }, [data]);

  const comparisonCards = useMemo(() => {
    if (!data?.comparison) return [];
    return [
      {
        label: 'Income',
        metric: data.comparison.income,
        invertGood: false,
      },
      {
        label: 'Expenses',
        metric: data.comparison.expense,
        invertGood: true,
      },
      {
        label: 'Net Cash Flow',
        metric: data.comparison.netCashFlow,
        invertGood: false,
      },
      {
        label: 'Savings Deposits',
        metric: data.comparison.savingsDeposits,
        invertGood: false,
      },
    ];
  }, [data]);

  return (
    <>
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Month-over-Month & Insights</h2>
            <p className="card-description">
              {data
                ? `Comparing ${data.selectedMonthLabel} against ${data.previousMonthLabel} (Africa/Addis_Ababa)`
                : 'Select a month to inspect trends and category breakdowns.'}
            </p>
          </div>
          <div className="form-field">
            <label htmlFor="analytics-month" className="form-label">
              Month
            </label>
            <input
              id="analytics-month"
              type="month"
              className="form-input filter-control"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
            />
          </div>
        </div>
      </section>

      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <section className="card">
          <p className="card-description">Loading analytics…</p>
        </section>
      ) : (
        data && (
          <>
            <section className="summary-strip" aria-label="Month-over-month comparison">
              {comparisonCards.map((card) => {
                const badge = formatDeltaBadge(card.metric.delta, {
                  invertGood: card.invertGood,
                });
                return (
                  <div className="meta-item" key={card.label}>
                    <div className="meta-label">{card.label}</div>
                    <div className="meta-value">
                      {formatCurrency(card.metric.current)}
                    </div>
                    <div className="tx-desc">
                      Prev: {formatCurrency(card.metric.previous)}
                    </div>
                    {badge && (
                      <span className={`delta-pill ${badge.tone}`}>
                        {badge.text}
                      </span>
                    )}
                  </div>
                );
              })}
            </section>

            <div className="card-grid">
              <section className="card" aria-labelledby="trend-chart-heading">
                <div>
                  <h3 id="trend-chart-heading" className="card-title">
                    6-Month Cash Flow & Savings Trend
                  </h3>
                  <p className="card-description">
                    Monthly totals in ETB across income, expenses, and savings deposits.
                  </p>
                </div>
                {barChartData && (
                  <div className="chart-box">
                    <Bar
                      data={barChartData}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { position: 'bottom' } },
                      }}
                    />
                  </div>
                )}
              </section>

              <section className="card" aria-labelledby="category-chart-heading">
                <div>
                  <h3 id="category-chart-heading" className="card-title">
                    Expense Breakdown ({data.selectedMonthLabel})
                  </h3>
                  <p className="card-description">
                    Spending distribution by category.
                  </p>
                </div>
                {doughnutData ? (
                  <div className="chart-box">
                    <Doughnut
                      data={doughnutData}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { position: 'bottom' } },
                      }}
                    />
                  </div>
                ) : (
                  <p className="card-description">
                    No expenses recorded in {data.selectedMonthLabel}.
                  </p>
                )}
              </section>
            </div>

            <section className="card" aria-labelledby="insights-heading">
              <div>
                <h3 id="insights-heading" className="card-title">
                  Data-Driven Insights
                </h3>
                <p className="card-description">
                  Generated automatically from your recorded transactions and savings
                  activity.
                </p>
              </div>
              <ul className="phase-list">
                {data.insights.map((insight, index) => (
                  <li className="phase-item" key={`${insight.title}-${index}`}>
                    <div>
                      <strong>{insight.title}</strong>
                      <div>
                        <span>{insight.detail}</span>
                      </div>
                    </div>
                    <span className={`delta-pill ${insight.type === 'positive' ? 'good' : insight.type === 'warning' ? 'bad' : 'neutral'}`}>
                      {insight.type}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )
      )}
    </>
  );
}
