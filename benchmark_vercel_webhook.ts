import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';

const prisma = new PrismaClient();

async function runBenchmark() {
  console.log("Starting benchmark...");
  const ITERATIONS = 50;

  // Setup data
  const user = await prisma.user.create({
    data: {
      email: `bench-${Date.now()}@test.com`,
      name: 'Bench User',
      role: 'ADMIN'
    }
  });

  const integration = await prisma.integration.create({
    data: {
      type: 'vercel',
      name: 'Vercel Bench',
      config: '{}',
    }
  });

  const watch = await prisma.deploymentWatch.create({
    data: {
      platform: 'vercel',
      projectId: 'prj_test',
      projectName: 'test',
      integrationId: integration.id,
    }
  });

  let seqTime = 0;
  let batchTime = 0;

  // Run Sequential
  console.log("Running Sequential...");
  for (let i = 0; i < ITERATIONS; i++) {
    const event = await prisma.integrationEvent.create({
      data: {
        integrationId: integration.id,
        eventType: 'deployment.error',
        payload: '{}',
        status: 'received'
      }
    });

    const start = performance.now();

    // Sequential
    const session = await prisma.session.create({
      data: {
        julesSessionId: `pending-vercel-${Date.now()}-${i}`,
        title: 'Fix Vercel build',
        prompt: 'test',
        state: 'PENDING',
        sourceId: 'sources/test/test',
        branch: 'main',
        triggeredBy: 'integration',
        triggerSource: `vercel:deployment:test-${i}`,
        triggerPayload: '{}',
      },
    });

    await prisma.integrationEvent.update({
      where: { id: event.id },
      data: {
        status: 'processed',
        processedAt: new Date(),
        sessionId: session.id,
      },
    });

    await prisma.deployment.create({
      data: {
        watchId: watch.id,
        externalId: `test-${i}`,
        platform: 'vercel',
        status: 'error',
        url: 'https://test.com',
        autoFixAttempted: true,
        autoFixSessionId: session.id,
      },
    });

    seqTime += performance.now() - start;
  }

  // Run Batched
  console.log("Running Batched...");
  for (let i = 0; i < ITERATIONS; i++) {
    const event = await prisma.integrationEvent.create({
      data: {
        integrationId: integration.id,
        eventType: 'deployment.error',
        payload: '{}',
        status: 'received'
      }
    });

    const start = performance.now();

    const sessionId = crypto.randomUUID();
    await prisma.$transaction([
      prisma.session.create({
        data: {
          id: sessionId,
          julesSessionId: `pending-vercel-batched-${Date.now()}-${i}`,
          title: 'Fix Vercel build',
          prompt: 'test',
          state: 'PENDING',
          sourceId: 'sources/test/test',
          branch: 'main',
          triggeredBy: 'integration',
          triggerSource: `vercel:deployment:test-batched-${i}`,
          triggerPayload: '{}',
        },
      }),
      prisma.integrationEvent.update({
        where: { id: event.id },
        data: {
          status: 'processed',
          processedAt: new Date(),
          sessionId: sessionId,
        },
      }),
      prisma.deployment.create({
        data: {
          watchId: watch.id,
          externalId: `test-batched-${i}`,
          platform: 'vercel',
          status: 'error',
          url: 'https://test.com',
          autoFixAttempted: true,
          autoFixSessionId: sessionId,
        },
      })
    ]);

    batchTime += performance.now() - start;
  }

  console.log(`\nResults over ${ITERATIONS} iterations:`);
  console.log(`Sequential: ${seqTime.toFixed(2)}ms (${(seqTime/ITERATIONS).toFixed(2)}ms avg)`);
  console.log(`Batched   : ${batchTime.toFixed(2)}ms (${(batchTime/ITERATIONS).toFixed(2)}ms avg)`);
  console.log(`Improvement: ${(((seqTime - batchTime) / seqTime) * 100).toFixed(2)}% faster`);

  // Cleanup
  await prisma.deployment.deleteMany({ where: { watchId: watch.id } });
  await prisma.deploymentWatch.delete({ where: { id: watch.id } });
  await prisma.integrationEvent.deleteMany({ where: { integrationId: integration.id } });
  await prisma.integration.delete({ where: { id: integration.id } });
  await prisma.user.delete({ where: { id: user.id } });

  await prisma.$disconnect();
}

runBenchmark().catch(e => {
  console.error(e);
  process.exit(1);
});
