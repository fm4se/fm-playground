sig Node { edges: set Node }
fact { no n: Node | n in n.edges }
pred someEdge { some edges }
run someEdge for 3
run { #Node = 2 } for 2
assert acyclicSelf { all n: Node | n not in n.edges }
check acyclicSelf for 3
