import { execSync } from "node:child_process";

const portToFree = process.argv[2] || "4000";

function freePort(port) {
  try {
    if (process.platform === "win32") {
      // Query active TCP connections on Windows
      const output = execSync("netstat -ano -p tcp", { encoding: "utf8" });
      const lines = output.split("\n");
      const pids = new Set();

      for (const line of lines) {
        const parts = line.trim().split(/\s+/);
        if (parts.length >= 5 && parts[0] === "TCP") {
          const localAddress = parts[1];
          const state = parts[3];
          const pid = parts[parts.length - 1];

          // Check if local address ends with :<port> (e.g., 0.0.0.0:4000 or [::]:4000)
          if (state === "LISTENING" && localAddress.endsWith(`:${port}`)) {
            const numPid = parseInt(pid, 10);
            if (numPid > 0 && numPid !== process.pid) {
              pids.add(numPid);
            }
          }
        }
      }

      for (const pid of pids) {
        try {
          console.log(`[free-port] Port ${port} is occupied by PID ${pid}. Terminating process...`);
          execSync(`taskkill /F /PID ${pid}`, { stdio: "ignore" });
          console.log(`[free-port] Port ${port} released successfully.`);
        } catch {
          // Process already ended
        }
      }
    } else {
      // macOS / Linux
      try {
        const pids = execSync(`lsof -ti:${port}`, { encoding: "utf8" })
          .trim()
          .split("\n");
        for (const pid of pids) {
          const numPid = parseInt(pid.trim(), 10);
          if (numPid > 0 && numPid !== process.pid) {
            console.log(`[free-port] Port ${port} is occupied by PID ${numPid}. Terminating process...`);
            execSync(`kill -9 ${numPid}`, { stdio: "ignore" });
            console.log(`[free-port] Port ${port} released successfully.`);
          }
        }
      } catch {
        // No process was listening
      }
    }
  } catch {
    // Graceful fallback: do not crash if inspection encounters permissions or formatting variances
  }
}

freePort(portToFree);
