package de.buw.fmp.alloy.api;

import edu.mit.csail.sdg.alloy4.XMLNode;
import edu.mit.csail.sdg.parser.CompModule;
import edu.mit.csail.sdg.translator.A4Solution;
import edu.mit.csail.sdg.translator.A4SolutionReader;
import java.io.File;
import java.util.Collections;

public class StoredSolution {
  private A4Solution solution;
  private CompModule module;
  private long lastAccessed;
  // Diff solutions come from a module the diff builds internally, so their signatures are not
  // the module's. For evaluation, their instance is read back against the module's signatures.
  private final boolean rebindForEval;
  private A4Solution evalSolution;

  public StoredSolution(CompModule module, A4Solution solution) {
    this(module, solution, false);
  }

  public StoredSolution(CompModule module, A4Solution solution, boolean rebindForEval) {
    this.module = module;
    this.solution = solution;
    this.rebindForEval = rebindForEval;
    this.lastAccessed = System.currentTimeMillis();
  }

  public CompModule getModule() {
    return module;
  }

  public A4Solution getSolution() {
    return solution;
  }

  /** The solution to evaluate expressions (parsed against {@link #getModule()}) on. */
  public A4Solution getSolutionForEval() throws Exception {
    if (!rebindForEval) {
      return solution;
    }
    if (evalSolution == null) {
      File xml = File.createTempFile("alloy_diff_eval", ".xml");
      try {
        solution.writeXML(xml.getAbsolutePath(), Collections.emptyList());
        evalSolution = A4SolutionReader.read(module.getAllReachableSigs(), new XMLNode(xml));
      } finally {
        xml.delete();
      }
    }
    return evalSolution;
  }

  public void setSolution(A4Solution solution) {
    this.lastAccessed = System.currentTimeMillis();
    this.solution = solution;
    this.evalSolution = null;
  }

  public long getLastAccessed() {
    return lastAccessed;
  }

  public void setLastAccessed(long lastAccessed) {
    this.lastAccessed = lastAccessed;
  }
}
