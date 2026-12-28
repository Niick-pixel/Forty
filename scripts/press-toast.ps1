# CI only, on Windows: does what Windows does when you press a button on a notification.
# It asks COM for the app's notification activator (starting the app if it isn't running) and hands over the button.
param([string]$Clsid, [string]$App, [string]$Arguments)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
[ComImport, Guid("53E31837-6600-4A81-9395-75CFFE746F94"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IPress { void Activate([MarshalAs(UnmanagedType.LPWStr)] string app, [MarshalAs(UnmanagedType.LPWStr)] string args, IntPtr data, uint count); }
public static class Presser {
  [DllImport("ole32.dll")] static extern int CoCreateInstance(ref Guid clsid, IntPtr outer, uint context, ref Guid iid, [MarshalAs(UnmanagedType.Interface)] out IPress made);
  public static void Go(string clsid, string app, string args) {
    Guid c = new Guid(clsid); Guid i = typeof(IPress).GUID; IPress p;
    int hr = CoCreateInstance(ref c, IntPtr.Zero, 4, ref i, out p); if (hr != 0) Marshal.ThrowExceptionForHR(hr); // 4: a program of its own
    p.Activate(app, args, IntPtr.Zero, 0);
  }
}
'@
[Presser]::Go($Clsid, $App, $Arguments)
