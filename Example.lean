import Mathlib

theorem square_nonnegative (x : ℝ) :
    x^2 ≥ 0 := by
  exact sq_nonneg x

theorem meet_example [Lattice α] (a b c : α) :
    a ≤ b ⊓ c ↔ a ≤ b ∧ a ≤ c := by
  exact le_inf_iff
