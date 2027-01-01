export const operators: Record<string,[number,string]> = {
 '→':[25,'\\to'],'↔':[20,'\\iff'],'∨':[30,'\\lor'],'∧':[35,'\\land'],
 '=':[50,'='],'≠':[50,'\\ne'],'≤':[50,'\\le'],'≥':[50,'\\ge'],'<':[50,'<'],'>':[50,'>'],'∈':[50,'\\in'],'∉':[50,'\\notin'],'⊆':[50,'\\subseteq'],
 '⊔':[65,'\\vee'],'⊓':[70,'\\wedge'],'∪':[65,'\\cup'],'∩':[70,'\\cap'],
 '+':[65,'+'],'-':[65,'-'],'*':[70,'\\cdot'],'/':[70,'/'],'^':[80,'^']
};
export const atoms: Record<string,string> = {"ℕ":"\\mathbb N","ℤ":"\\mathbb Z","ℚ":"\\mathbb Q","ℝ":"\\mathbb R","ℂ":"\\mathbb C","∞":"\\infty","α":"\\alpha","β":"\\beta","γ":"\\gamma","δ":"\\delta","ε":"\\epsilon","ζ":"\\zeta","η":"\\eta","θ":"\\theta","ι":"\\iota","κ":"\\kappa","λ":"\\lambda","μ":"\\mu","ν":"\\nu","ξ":"\\xi","π":"\\pi","ρ":"\\rho","σ":"\\sigma","τ":"\\tau","φ":"\\phi","χ":"\\chi","ψ":"\\psi","ω":"\\omega"};
export const keywords: Record<string,string> = {"theorem":"Theorem","lemma":"Lemma","corollary":"Corollary","def":"Definition","abbrev":"Abbreviation","example":"Example","structure":"Structure","class":"Class","instance":"Instance","have":"Claim","let":"Let","intro":"Introduce","exact":"By","apply":"Apply","show":"Show","suffices":"It suffices to show","rw":"Rewrite using","simp":"Simplify","simpa":"By simplification","calc":"Calculation","case":"Case","induction":"Induction on","cases":"Cases on","rfl":"Reflexivity","constructor":"Construct","obtain":"Obtain","choose":"Choose","use":"Choose","contradiction":"Contradiction","assumption":"By assumption"};
