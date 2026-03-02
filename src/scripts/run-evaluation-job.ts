import {
  getEvaluationJobById,
  markEvaluationJobCompleted,
  markEvaluationJobFailed,
  markEvaluationJobRunning,
  upsertEvaluationResult,
} from '../db/repository.js';
import { initTrendLabDb } from '../db/repository.js';
import { RepoEvaluatorService } from '../services/repo-evaluator.service.js';
import { logger } from '../utils/logger.js';

async function main() {
  const jobId = process.argv[2];
  if (!jobId) {
    throw new Error('jobId is required');
  }

  await initTrendLabDb();
  const job = await getEvaluationJobById(jobId);
  if (!job) {
    throw new Error(`Evaluation job not found: ${jobId}`);
  }

  const evaluator = new RepoEvaluatorService();

  try {
    await markEvaluationJobRunning({ id: jobId });
    const evaluated = await evaluator.evaluateRepoUrl(String(job.repo_url));

    await markEvaluationJobRunning({ id: jobId, repoFullName: evaluated.repoFullName });

    await upsertEvaluationResult({
      jobId,
      repoFullName: evaluated.repoFullName,
      repoUrl: evaluated.repoUrl,
      viabilityScore: evaluated.viability.viabilityScore,
      verdict: evaluated.viability.verdict,
      confidence: evaluated.viability.confidence,
      suggestedMonetizationModel: evaluated.viability.suggestedMonetizationModel,
      factorScores: evaluated.viability.factorScores,
      reasons: evaluated.viability.reasons,
      signals: evaluated.viability.signals,
      rankedRepo: evaluated.rankedRepo,
    });

    await markEvaluationJobCompleted({ id: jobId, repoFullName: evaluated.repoFullName });

    console.log(
      JSON.stringify(
        {
          ok: true,
          jobId,
          repo: evaluated.repoFullName,
          verdict: evaluated.viability.verdict,
          viabilityScore: evaluated.viability.viabilityScore,
        },
        null,
        2,
      ),
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await markEvaluationJobFailed({ id: jobId, error: message });
    logger.error('Evaluation job failed', { jobId, error: message });
    throw error;
  }
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
});
