const mongoose = require('mongoose');

const userBudgetSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true, required: true, index: true },
    user_id: { type: Number, unique: true, required: true },
    monthly_budget: { type: Number, default: 10000.0 },
    rent_estimate: { type: Number, default: 5500.0 },
    food_estimate: { type: Number, default: 2500.0 },
    transport_estimate: { type: Number, default: 600.0 },
    utilities_estimate: { type: Number, default: 500.0 },
    misc_estimate: { type: Number, default: 900.0 },
    preferred_locality: { type: String, default: 'Khandwa Road' },
    updated_at: { type: Date, default: () => new Date() },
  },
  { collection: 'user_budgets' }
);

userBudgetSchema.methods.toDict = function toDict() {
  const totalExpenses =
    (this.rent_estimate || 0) +
    (this.food_estimate || 0) +
    (this.transport_estimate || 0) +
    (this.utilities_estimate || 0) +
    (this.misc_estimate || 0);

  return {
    user_id: this.user_id,
    monthly_budget: this.monthly_budget,
    rent_estimate: this.rent_estimate,
    food_estimate: this.food_estimate,
    transport_estimate: this.transport_estimate,
    utilities_estimate: this.utilities_estimate,
    misc_estimate: this.misc_estimate,
    total_expenses: totalExpenses,
    remaining_balance: (this.monthly_budget || 0) - totalExpenses,
    preferred_locality: this.preferred_locality,
    updated_at: this.updated_at ? this.updated_at.toISOString() : null,
  };
};

module.exports = mongoose.model('UserBudget', userBudgetSchema);
