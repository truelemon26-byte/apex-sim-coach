# Apex Career Sim 1.5.35

There is now only one Garage in the app. The wheel and sim-hardware page that used to sit in the sidebar as "Garage & Setup" has moved into **Settings → Wheel & Hardware**. Everything on it works exactly as before: sim connections, the SimHub guide, the FOV calculator, wheel and pedals (FFB settings, rotation and the T300 fans), and car setup basics. Open Settings and pick the **Wheel & Hardware** tab at the top. The "Garage" you see in Career Mode (cars, bays, premises and garage doors) is the only Garage now.

Nothing dead-ends. The Dashboard's "Sim setup" buttons and the SimHub "Setup guide" button go straight to the right part of Settings → Wheel & Hardware, and anything still pointing at the old page (for example a tray-mode snapshot saved by 1.5.34) lands there too.

The installer is now signed. Apex-Career-Sim-1.5.35.exe, the app inside it and its uninstaller carry an Authenticode signature (SHA-256, RFC 3161 timestamp) from the self-signed "Apex Career Sim" certificate.

## Trust the certificate once on your PC (2 steps)

1. Download **Apex-Career-Sim-CodeSign.cer** and **Trust-Apex-Career-Sim-Cert.ps1** from this release into the same folder as the installer.
2. Right-click **Trust-Apex-Career-Sim-Cert.ps1** → **Run with PowerShell** (or run powershell -ExecutionPolicy Bypass -File .\Trust-Apex-Career-Sim-Cert.ps1). When Windows asks whether to install the certificate, check the thumbprint is **885FB85C9C2AF4AD168731F2BFAD6BDF48D9D348** and click **Yes**. The script then checks the installer's signature for you.

You only do this once per PC. Run it as Administrator if you want it trusted for every Windows user on the PC. The .cer file is the public certificate only: it can't sign anything. Because the certificate is self-signed, other PCs that haven't run the trust step will still see a warning, and SmartScreen can still say "Windows protected your PC" for a brand-new download until it builds a reputation. If it does, click **More info**, check the publisher reads **Apex Career Sim**, then **Run anyway**.

To remove the trust later: open certmgr.msc, then delete "Apex Career Sim" from Trusted Root Certification Authorities and Trusted Publishers.

Nobody drove this build.
