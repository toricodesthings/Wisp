# Windows side of memory.mjs: reads "sample <pid>" and "pretend-display <pid> <0|1>" lines, answers one JSON line each.
$ErrorActionPreference = "Stop"
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class WispMem {
    [StructLayout(LayoutKind.Sequential)] struct Counters {
        public uint cb, faults;
        public UIntPtr peakWs, ws, peakPaged, paged, peakNonPaged, nonPaged, pagefile, peakPagefile, privateUsage, privateWs;
        public ulong sharedCommit;
    }
    delegate bool EnumProc(IntPtr hwnd, IntPtr l);
    [DllImport("kernel32")] static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);
    [DllImport("kernel32")] static extern bool CloseHandle(IntPtr h);
    [DllImport("kernel32")] static extern bool GetProcessTimes(IntPtr h, out long start, out long exit, out long kernel, out long user);
    [DllImport("psapi")] static extern bool GetProcessMemoryInfo(IntPtr h, out Counters c, uint cb);
    [DllImport("user32")] static extern bool EnumWindows(EnumProc f, IntPtr l);
    [DllImport("user32")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
    [DllImport("user32", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr hwnd, StringBuilder s, int n);
    [DllImport("user32")] static extern IntPtr SendMessage(IntPtr hwnd, uint msg, IntPtr w, IntPtr l);

    public static long[] Read(uint pid) {
        var h = OpenProcess(0x1000, false, pid);
        if (h == IntPtr.Zero) return null;
        Counters c;
        var ok = GetProcessMemoryInfo(h, out c, (uint)Marshal.SizeOf(typeof(Counters)));
        long start, exit, kernel, user;
        GetProcessTimes(h, out start, out exit, out kernel, out user);
        CloseHandle(h);
        return ok ? new long[] { (long)c.privateWs, (long)c.privateUsage, (kernel + user) / 10000, (long)c.sharedCommit } : null;
    }

    // Sends the app the console-display power message Windows would, without touching the real display; user32 copies the payload across.
    public static int Display(uint pid, bool on) {
        var sent = 0;
        var data = new byte[24];
        new Guid("6fe69556-704a-47a0-8f24-c28d936fda47").ToByteArray().CopyTo(data, 0);
        data[16] = 4;
        data[20] = (byte)(on ? 1 : 0);
        var at = Marshal.AllocHGlobal(24);
        Marshal.Copy(data, 0, at, 24);
        EnumWindows((hwnd, l) => {
            uint owner;
            GetWindowThreadProcessId(hwnd, out owner);
            var title = new StringBuilder(16);
            GetWindowText(hwnd, title, 16);
            if (owner == pid && title.ToString() == "Wisp") { SendMessage(hwnd, 0x218, (IntPtr)0x8013, at); sent++; }
            return true;
        }, IntPtr.Zero);
        Marshal.FreeHGlobal(at);
        return sent;
    }
}
"@

function Get-Tree([uint32]$root) {
    $all = Get-CimInstance Win32_Process -Property ProcessId, ParentProcessId, Name, CommandLine -Filter "Name='msedgewebview2.exe' OR ProcessId=$root"
    $ids = @{ $root = $true }
    do {
        $before = $ids.Count
        foreach ($p in $all) { if ($ids[$p.ParentProcessId]) { $ids[$p.ProcessId] = $true } }
    } while ($ids.Count -gt $before)
    $all | Where-Object { $ids[$_.ProcessId] }
}

function Get-Kind($p, [uint32]$root) {
    if ($p.ProcessId -eq $root) { return "wisp.exe" }
    if ($p.CommandLine -notmatch "--type=([\w-]+)") { return "browser" }
    $kind = $Matches[1]
    if ($p.CommandLine -match "--utility-sub-type=([\w.]+)") { return "$kind/$($Matches[1])" }
    $kind
}

while ($null -ne ($line = [Console]::In.ReadLine())) {
    $cmd, $id, $arg = $line.Split(" ")
    $answer = switch ($cmd) {
        "sample" {
            @(Get-Tree $id | ForEach-Object {
                    $m = [WispMem]::Read($_.ProcessId)
                    if ($m) { @{ pid = $_.ProcessId; kind = (Get-Kind $_ $id); pws = $m[0]; commit = $m[1]; cpu = $m[2]; shared = $m[3] } }
                })
        }
        "args" { (Get-Tree $id | Where-Object { (Get-Kind $_ $id) -eq "browser" }).CommandLine }
        "pretend-display" { [WispMem]::Display($id, $arg -eq "1") }
    }
    [Console]::Out.WriteLine((ConvertTo-Json -Compress -Depth 4 -InputObject $answer))
}
