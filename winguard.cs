using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;

public class WinGuard {
    [DllImport("user32.dll")]
    public static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll")]
    public static extern bool SetForegroundWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);

    [DllImport("user32.dll")]
    public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);

    [DllImport("user32.dll")]
    public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

    [DllImport("user32.dll")]
    public static extern bool IsWindowVisible(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    public static List<string> GetOpenWindows() {
        List<string> list = new List<string>();
        int myPid = Process.GetCurrentProcess().Id;

        EnumWindows((hWnd, lParam) => {
            if (!IsWindowVisible(hWnd)) return true;

            StringBuilder sb = new StringBuilder(512);
            int len = GetWindowText(hWnd, sb, 512);
            if (len == 0) return true;

            string title = sb.ToString();
            if (title == "Program Manager" || title == "Windows Shell Experience Host") return true;

            uint pid = 0;
            GetWindowThreadProcessId(hWnd, out pid);
            if (pid == myPid) return true;

            string procName = "";
            try {
                procName = Process.GetProcessById((int)pid).ProcessName;
            } catch {
                procName = "app";
            }

            if (procName.ToLower().Contains("typeflow")) return true;

            list.Add(hWnd.ToInt64() + "|" + pid + "|" + procName + "|" + title.Replace("|", "/"));
            return true;
        }, IntPtr.Zero);

        return list;
    }

    public static void Main(string[] args) {
        if (args.Length > 0 && args[0] == "--list") {
            foreach (string w in GetOpenWindows()) {
                Console.WriteLine(w);
            }
            return;
        }

        if (args.Length > 0 && args[0] == "--stream") {
            string line;
            while ((line = Console.ReadLine()) != null) {
                line = line.Trim();
                if (line == "get") {
                    IntPtr hwnd = GetForegroundWindow();
                    StringBuilder sb = new StringBuilder(512);
                    GetWindowText(hwnd, sb, 512);
                    uint pid = 0;
                    GetWindowThreadProcessId(hwnd, out pid);
                    Console.WriteLine(hwnd.ToInt64() + "|" + pid + "|" + sb.ToString().Replace("|", "/"));
                } else if (line == "list") {
                    foreach (string w in GetOpenWindows()) {
                        Console.WriteLine("ITEM|" + w);
                    }
                    Console.WriteLine("END");
                } else if (line.StartsWith("focus ")) {
                    long val;
                    if (long.TryParse(line.Substring(6), out val)) {
                        IntPtr hwnd = new IntPtr(val);
                        ShowWindow(hwnd, 9); // SW_RESTORE
                        SetForegroundWindow(hwnd);
                        Console.WriteLine("OK");
                    } else {
                        Console.WriteLine("ERR");
                    }
                } else if (line == "exit") {
                    break;
                }
            }
            return;
        }

        IntPtr cur = GetForegroundWindow();
        StringBuilder s = new StringBuilder(512);
        GetWindowText(cur, s, 512);
        uint p = 0;
        GetWindowThreadProcessId(cur, out p);
        Console.WriteLine(cur.ToInt64() + "|" + p + "|" + s.ToString().Replace("|", "/"));
    }
}
