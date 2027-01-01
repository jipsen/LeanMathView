import Mathlib

theorem square_nonnegative (x : ℝ) :
    x^2 ≥ 0 := by
  exact sq_nonneg x

theorem meet_example [Lattice α] (a b c : α) :
    a ≤ b ⊓ c ↔ a ≤ b ∧ a ≤ c := by
  exact le_inf_iff

lemma root_example (x : ℝ) : Real.sqrt (x^2) = Real.sqrt (x^2) := by
  rfl

example (f : ℕ → ℕ) (n : ℕ) :
    (∑ i ∈ Finset.range n, f i) = (∑ i ∈ Finset.range n, f i) := by
  rfl

example (P Q : ℕ → Prop) : ∀ x : ℕ, P x ∧ Q x → Q x ∧ P x := by
  intro x h
  exact ⟨h.2, h.1⟩
