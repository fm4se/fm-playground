package de.buw.fmp.alloy.api;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.json.JSONObject;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
class DiffControllerTest {

  private static final String MODEL_BASE = "sig A { r: set A }\n";
  private static final String MODEL_STRICTER = "sig A { r: set A }\nfact { no r }\n";

  @Autowired private DiffController diffController;
  @Autowired private AlloyInstanceController instanceController;

  @BeforeEach
  void setUp() {
    resetState();
  }

  @AfterEach
  void tearDown() {
    resetState();
  }

  private void resetState() {
    AlloyInstanceController.instances.clear();
    AlloyInstanceController.running = 0;
    AlloyInstanceController.MAX_RUNNING = 10;
    AlloyInstanceController.TIME_OUT = 60;
  }

  @Test
  void contextLoads() {
    assertNotNull(diffController);
  }

  @Test
  void rejectsNullOrBlankModels() {
    JSONObject nullResp = new JSONObject(diffController.runDiffFromRequest(null));
    assertTrue(nullResp.has("error"));

    DiffRequest blankReq = new DiffRequest();
    blankReq.setLeftCode("   ");
    blankReq.setRightCode(MODEL_BASE);
    JSONObject blankResp = new JSONObject(diffController.runDiffFromRequest(blankReq));
    assertTrue(blankResp.has("error"));
  }

  // Left is the previous model, right the current one. 
  // MODEL_STRICTER only forbids r, so previous has instances that current lacks (some r), 
  // and current has none that previous lacks.

  @Test
  void findsSemanticDifferenceAndSupportsNextWitness() {
    DiffRequest req = new DiffRequest();
    req.setLeftCode(MODEL_BASE);
    req.setRightCode(MODEL_STRICTER);
    req.setAnalysis("not-current-but-previous");
    req.setScope(3);

    JSONObject resp = new JSONObject(diffController.runDiffFromRequest(req));
    assertFalse(resp.has("error"), "Unexpected error: " + resp);
    assertTrue(resp.optBoolean("satisfiable"));
    String specId = resp.getString("specId");
    assertNotNull(specId);
    assertTrue(resp.has("tabularInstance"));

    // Next witness (with quoted JSON body as sent by POST endpoint)
    JSONObject nextResp = new JSONObject(diffController.getNextWitnessPost("\"" + specId + "\""));
    assertNotNull(nextResp);
  }

  @Test
  void noInstancesOfStricterCurrentAreMissingFromPrevious() {
    DiffRequest req = new DiffRequest();
    req.setLeftCode(MODEL_BASE);
    req.setRightCode(MODEL_STRICTER);
    req.setAnalysis("not-previous-but-current");
    req.setScope(3);

    JSONObject resp = new JSONObject(diffController.runDiffFromRequest(req));
    assertTrue(resp.has("error"), "Expected no difference, got: " + resp);
    assertTrue(resp.getString("error").contains("No semantic differences"));
  }

  @Test
  void findsInstancesOfRelaxedCurrentMissingFromPrevious() {
    DiffRequest req = new DiffRequest();
    req.setLeftCode(MODEL_STRICTER);
    req.setRightCode(MODEL_BASE);
    req.setAnalysis("not-previous-but-current");
    req.setScope(3);

    JSONObject resp = new JSONObject(diffController.runDiffFromRequest(req));
    assertFalse(resp.has("error"), "Unexpected error: " + resp);
    assertTrue(resp.optBoolean("satisfiable"));
  }

  private JSONObject evalOn(JSONObject witness, String expr) throws Exception {
    return new JSONObject(instanceController.eval(witness.getString("specId"), expr, 0));
  }

  @Test
  void evaluatesExpressionsOnADiffWitness() throws Exception {
    DiffRequest req = new DiffRequest();
    req.setLeftCode(MODEL_BASE);
    req.setRightCode(MODEL_STRICTER);
    req.setAnalysis("common-witness");
    req.setScope(3);
    JSONObject witness = new JSONObject(diffController.runDiffFromRequest(req));
    assertFalse(witness.has("error"), "Unexpected error: " + witness);

    JSONObject result = evalOn(witness, "A.r in A");

    assertFalse(result.has("error"), "Unexpected error: " + result);
    assertTrue(result.getString("result").equals("true"));
  }

  @Test
  void evaluatesPreviousOnlySignaturesOnAPreviousOnlyWitness() throws Exception {
    // The witness is an instance of previous, so previous's signatures must be usable.
    DiffRequest req = new DiffRequest();
    req.setLeftCode("sig A {}\nsig B {}\n");
    req.setRightCode("sig A {}\nfact { no A }\n");
    req.setAnalysis("not-current-but-previous");
    req.setScope(2);
    JSONObject witness = new JSONObject(diffController.runDiffFromRequest(req));
    assertFalse(witness.has("error"), "Unexpected error: " + witness);

    // B exists only in previous: with current's signatures it "cannot be found".
    JSONObject result = evalOn(witness, "B in B");

    assertFalse(result.has("error"), "Unexpected error: " + result);
    assertTrue(result.getString("result").equals("true"));
  }

  @Test
  void detectsEquivalentModels() {
    DiffRequest req = new DiffRequest();
    req.setLeftCode(MODEL_BASE);
    req.setRightCode(MODEL_BASE);
    req.setAnalysis("semantic-relation");
    req.setScope(3);

    JSONObject resp = new JSONObject(diffController.runDiffFromRequest(req));
    assertTrue(resp.has("error"));
    assertTrue(resp.getString("error").toLowerCase().contains("equivalent"));
  }

  @Test
  void findsCommonWitness() {
    DiffRequest req = new DiffRequest();
    req.setLeftCode(MODEL_BASE);
    req.setRightCode(MODEL_STRICTER);
    req.setAnalysis("common-witness");
    req.setScope(3);

    JSONObject resp = new JSONObject(diffController.runDiffFromRequest(req));
    assertFalse(resp.has("error"), "Unexpected error: " + resp);
    assertTrue(resp.optBoolean("satisfiable"));
    assertNotNull(resp.getString("specId"));
  }

  @Test
  void unknownSpecIdReturnsError() {
    JSONObject resp = new JSONObject(diffController.getNextWitnessGet("nonexistent-spec-id", null));
    assertTrue(resp.has("error"));
    assertTrue(resp.getString("error").contains("No diff solution found"));
  }
}
