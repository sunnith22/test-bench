import mongoose from 'mongoose';

const engineCodeTargetSchema = new mongoose.Schema(
  {
    engineCode: { type: String, required: true, unique: true, index: true },
    label: String,
    powerLowerBand: { type: Number, required: true },
    powerUpperBand: Number,
    declaredMaxPower: Number,
    powerBandMinRpm: { type: Number, required: true },
    powerBandMaxRpm: { type: Number, required: true },
    torqueLowerBand: { type: Number, required: true },
    torqueUpperBand: Number,
    declaredMaxTorque: Number,
    torqueBandMinRpm: { type: Number, required: true },
    torqueBandMaxRpm: { type: Number, required: true },
  },
  { timestamps: true }
);

export const EngineCodeTarget = mongoose.model('EngineCodeTarget', engineCodeTargetSchema);
