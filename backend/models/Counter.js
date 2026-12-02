const mongoose = require('mongoose');

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

const Counter = mongoose.model('Counter', counterSchema);

/**
 * Atomically get the next integer sequence ID for a given collection name.
 */
async function getNextSequence(name) {
  const doc = await Counter.findByIdAndUpdate(
    name,
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return doc.seq;
}

/**
 * Ensure counter is at least `minSeq` (used after importing/migrating existing IDs).
 */
async function syncSequence(name, minSeq) {
  const existing = await Counter.findById(name);
  if (!existing || existing.seq < minSeq) {
    await Counter.findByIdAndUpdate(
      name,
      { $set: { seq: minSeq } },
      { upsert: true }
    );
  }
}

module.exports = { Counter, getNextSequence, syncSequence };
