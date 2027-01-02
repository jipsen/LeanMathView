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

example (a b : ℝ) : Set.Icc a b = Set.Icc a b := by
  rfl

example (f : ℝ → ℝ) (s : Set ℝ) : f '' s = Set.image f s := by
  rfl

example (f : ℝ → ℝ) (s : Set ℝ) : f ⁻¹' s = Set.preimage f s := by
  rfl

example (x y z : ℝ) : x / (y / z) = x / (y / z) := by
  rfl

example : (fun (x : ℝ) (y : ℝ) => max x y) = (fun x y => max x y) := by
  rfl

example (xs ys : List Nat) :
    List.length (xs ++ ys) = List.length xs + List.length ys := by
  simp

example (X : Type) (s : Set X) : {x : X | x ∈ s} = s := by
  rfl

example (a b : ℕ) : Nat.gcd a b ∣ a := by
  exact Nat.gcd_dvd_left a b

example (s : Set ℝ) : interior s ⊆ closure s := by
  exact interior_subset.trans subset_closure

example (P Q : Prop) :
    (P ∧ Q) ↔
    (Q ∧ P) := by
  exact and_comm

example (I : Type) (A : I → Type) (i : I) : A i → A i := by
  intro x
  exact x
