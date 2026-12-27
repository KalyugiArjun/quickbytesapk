import mongoose from 'mongoose';

/**
 * Executes `work(session)` inside a MongoDB ACID transaction when running on a
 * replica set / Atlas cluster. Gracefully falls back to `work(null)` on
 * standalone local MongoDB instances that do not support multi-doc transactions.
 */
export const runInTransaction = async (work) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (err) {
    const msg = String(err?.message || '');
    const isStandaloneNoTx =
      err?.code === 20 ||
      err?.codeName === 'IllegalOperation' ||
      msg.includes('Transaction numbers are only allowed on a replica set member') ||
      msg.includes('sessions are not supported');

    if (isStandaloneNoTx) {
      return await work(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
};
