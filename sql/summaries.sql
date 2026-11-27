-- Reproducible summary queries over replication-level results (DuckDB).
-- Input: results/replications/main.parquet (one row per scenario x policy x replication).

-- 1. Headline metrics per scenario and policy
CREATE OR REPLACE TABLE headline AS
SELECT scenario, policy, COUNT(*) AS reps,
       AVG(fill_rate) AS fill_rate,
       MIN(worst_site_fill) AS worst_site_fill_min,
       AVG(worst_site_fill) AS worst_site_fill_mean,
       AVG(uncovered_dde) AS uncovered_dde,
       AVG(expiry_aed) AS expiry_aed_network,
       AVG(e0_expiry_aed) AS expiry_aed_upstream_agents,
       AVG(avg_inventory_aed) AS avg_inventory_aed,
       AVG(premium_aed) AS emergency_premium_aed,
       AVG(transfer_aed) AS transfer_cost_aed,
       AVG(fees_aed) AS cancel_defer_fees_aed,
       -- operating cost excludes total procurement spend (no double counting of acquisition)
       AVG(operating_cost_aed) AS operating_cost_aed
FROM read_parquet('results/replications/main.parquet')
GROUP BY scenario, policy
ORDER BY scenario, policy;

-- 2. Paired difference versus P0 (same scenario and replication = common random numbers)
CREATE OR REPLACE TABLE paired_vs_p0 AS
SELECT a.scenario, a.policy,
       AVG(a.uncovered_dde - b.uncovered_dde) AS d_uncovered_dde,
       AVG(a.expiry_aed - b.expiry_aed) AS d_expiry_aed,
       AVG(a.avg_inventory_aed - b.avg_inventory_aed) AS d_avg_inventory_aed,
       COUNT(*) AS pairs
FROM read_parquet('results/replications/main.parquet') a
JOIN read_parquet('results/replications/main.parquet') b
  ON a.scenario = b.scenario AND a.rep = b.rep AND b.policy = 'P0'
WHERE a.policy <> 'P0'
GROUP BY a.scenario, a.policy
ORDER BY a.scenario, a.policy;

-- 3. Recovery censoring: never silently exclude unrecovered runs
CREATE OR REPLACE TABLE recovery_censoring AS
SELECT scenario, policy,
       AVG(CASE WHEN service_recovered THEN 1 ELSE 0 END) AS share_recovered,
       AVG(service_recovery_days) AS restricted_mean_recovery_days
FROM read_parquet('results/replications/main.parquet')
WHERE service_recovered IS NOT NULL
GROUP BY scenario, policy
ORDER BY scenario, policy;
