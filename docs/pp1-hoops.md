# PP1 fabric photo and hoop selection

Load a PES file in Pattern Preview. You can also use **Preview PES offline**.

- If you know the frame size, select **70 × 70 mm** or **100 × 100 mm** in **Hoop**. This works without a photo.
- In **Auto**, a successfully aligned photo determines the size. Without a photo, the preview uses the reported machine limit, or 100 mm offline. The reported limit may describe the machine even when a smaller frame is attached. Always check the displayed field against the installed frame.
- For automatic placement, choose **Fabric photo**. Take a straight overhead photo with the mounting side at the top and all four markers visible. On desktop you can use **Phone QR** over trusted Wi-Fi. The one-photo transfer uses unencrypted HTTP and expires after three minutes.
- Check the detected size, the inner edge and the mounting side before accepting the overlay. If the mount is hidden, the algorithm assumes that the mounting side is at the top. Remove the photo before changing the selector. Removing a 70 mm photo retains the smaller limit until you change it.
- Use **Align** to set the centre in mm, or enable **Move by** for a relative adjustment. Positive X moves right and positive Y moves down. **Rotate** accepts degrees. The dashed design outline turns red when outside the field.
- A mismatch with an explicit selection or a field larger than the machine limit blocks upload. Check the installed frame, remove the photo and correct the selection before trying again. Always run Mask Trace before stitching.

## Geometry and validation

The large profile uses a 130 mm opening and a centred 100 mm field. The experimental MFP70 profile uses a 95.5 mm opening and a centred 70 mm field. Its initial marker model uses the [community measurements in PR #95](https://github.com/jhbruhn/respira/pull/95#issuecomment-6131234384) and the [marker reference](https://github.com/jhbruhn/respira/pull/95#issuecomment-5456253372). The 9 mm inset and 4 mm gap are provisional. The model assumes an 11.6 mm marker and uses the large frame's 8.9 mm depth estimate to locate the edge search region. The final transformation uses the four fitted inner edges.

Only the 100 mm frame has been tested with full real-world photos so far. The smaller frame has been tested with simulated scenes and marker samples. No physical accuracy estimate is available for MFP70. Useful checks on real hardware include a straight overhead photo with all four markers, a measurement of marker height above fabric, and a centred test design on stable scrap fabric. Never infer the installed frame solely from the Bluetooth maximum dimensions.
