method Abs(x: int) returns (y: int)
  ensures y >= 0
{
  if x < 0 { y := -x; } else { y := x; }
}

method Main() {
  var a := Abs(-3);
  print a;
}
