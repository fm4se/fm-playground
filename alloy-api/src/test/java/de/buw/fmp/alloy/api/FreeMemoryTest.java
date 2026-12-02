package de.buw.fmp.alloy.api;

import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

public class FreeMemoryTest {

  @BeforeEach
  void setUp() {
    resetControllerState();
  }

  @AfterEach
  void tearDown() {
    resetControllerState();
  }

  private void resetControllerState() {
    AlloyInstanceController.instances.clear();
    AlloyInstanceController.running = 0;
    AlloyInstanceController.MAX_RUNNING = 10;
    AlloyInstanceController.TIME_OUT = 60;
  }

  @Test
  void freeMemoryTest() {
    AlloyInstanceController.TIME_OUT = 2;
    AlloyInstanceControllerLocal controller = new AlloyInstanceControllerLocal();
    printMemoryUsage("before execution");
    String result = "";
    try {
      result = controller.getInstance(Specs.LONG_CODE, 0);
    } catch (Exception e) {
      e.printStackTrace();
    }
    printMemoryUsage("after timeout");
    assertTrue(result.contains("error") && result.contains("timed out"));
    System.gc();
    // wait briefly for gc
    try {
      Thread.sleep(200);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    }
    printMemoryUsage("after gc");
  }

  private void printMemoryUsage(String when) {
    long mem = Runtime.getRuntime().totalMemory() - Runtime.getRuntime().freeMemory();
    // in gb
    System.out.println("Memory used: " + mem / 1024 / 1024 + " MB " + when);
  }
}
