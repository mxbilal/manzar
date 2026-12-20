# Sets the rate Windows runs the default test microphone at, such as 192000. For test machines only.
param([int]$Rate, [string]$Name = "CABLE Output*")

Add-Type @"
using System;
using System.Runtime.InteropServices;

[ComImport, Guid("f8679f50-850a-41cf-9c72-430f290290c8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IPolicyConfig {
    [PreserveSig] int GetMixFormat([MarshalAs(UnmanagedType.LPWStr)] string id, out IntPtr format);
    [PreserveSig] int GetDeviceFormat([MarshalAs(UnmanagedType.LPWStr)] string id, int isDefault, out IntPtr format);
    [PreserveSig] int ResetDeviceFormat([MarshalAs(UnmanagedType.LPWStr)] string id);
    [PreserveSig] int SetDeviceFormat([MarshalAs(UnmanagedType.LPWStr)] string id, IntPtr endpoint, IntPtr mix);
}

[ComImport, Guid("870af99c-171d-4f9e-af0d-e63df40c2bc9")]
class PolicyConfig { }

public static class MicRate {
    // WAVEFORMATEXTENSIBLE, stereo.
    static IntPtr Format(int rate, short bits, bool isFloat) {
        IntPtr p = Marshal.AllocCoTaskMem(40);
        short align = (short)(2 * bits / 8);
        Marshal.WriteInt16(p, 0, unchecked((short)0xFFFE));
        Marshal.WriteInt16(p, 2, 2);
        Marshal.WriteInt32(p, 4, rate);
        Marshal.WriteInt32(p, 8, rate * align);
        Marshal.WriteInt16(p, 12, align);
        Marshal.WriteInt16(p, 14, bits);
        Marshal.WriteInt16(p, 16, 22);
        Marshal.WriteInt16(p, 18, bits);
        Marshal.WriteInt32(p, 20, 3);
        byte[] kind = new Guid((isFloat ? "00000003" : "00000001") + "-0000-0010-8000-00aa00389b71").ToByteArray();
        Marshal.Copy(kind, 0, IntPtr.Add(p, 24), 16);
        return p;
    }

    public static int Set(string id, int rate) {
        return ((IPolicyConfig)new PolicyConfig()).SetDeviceFormat(id, Format(rate, 16, false), Format(rate, 32, true));
    }

    public static int Get(string id) {
        IntPtr format;
        int result = ((IPolicyConfig)new PolicyConfig()).GetMixFormat(id, out format);
        return result < 0 ? result : Marshal.ReadInt32(format, 4);
    }
}
"@

$mic = Get-PnpDevice -Class AudioEndpoint -Status OK | Where-Object FriendlyName -Like $Name | Select-Object -First 1
$id = $mic.InstanceId.Replace("SWD\MMDEVAPI\", "").ToLower()
$result = [MicRate]::Set($id, $Rate)
Start-Sleep 2
$now = [MicRate]::Get($id)
"$($mic.FriendlyName): asked for $Rate Hz (result $result), now $now Hz"
if ($now -ne $Rate) { exit 1 }
