import { PrismaClient, PurposeCategory, RequestStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { addUtcDays, toUtcDay } from "../src/lib/domain/forecasting";
import { generateNoDuesReferenceId } from "../src/lib/domain/no-dues";
import { calculatePriorityScore } from "../src/lib/domain/priority";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding LabSync database...");

  // Clean existing demo data in dependency order so seeding is idempotent
  await prisma.auditLog.deleteMany();
  await prisma.damageFlag.deleteMany();
  await prisma.noDuesCertificate.deleteMany();
  await prisma.borrowRequest.deleteMany();
  await prisma.component.deleteMany();
  await prisma.user.deleteMany();

  const adminPasswordHash = await bcrypt.hash("Admin@123", 10);
  const studentPasswordHash = await bcrypt.hash("Student@123", 10);

  const admin = await prisma.user.create({
    data: {
      name: "Prof. Vikram Kulkarni",
      email: "admin@labsync.edu",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
      rollNumber: "FAC-ECE-01",
      department: "Electronics & Computer Engineering",
    },
  });

  const aarav = await prisma.user.create({
    data: {
      name: "Aarav Sharma",
      email: "aarav.sharma@labsync.edu",
      passwordHash: studentPasswordHash,
      role: "STUDENT",
      rollNumber: "CS2026-042",
      department: "Computer Science & Engineering",
    },
  });

  const priya = await prisma.user.create({
    data: {
      name: "Priya Patel",
      email: "priya.patel@labsync.edu",
      passwordHash: studentPasswordHash,
      role: "STUDENT",
      rollNumber: "CS2026-019",
      department: "Computer Science & Engineering",
    },
  });

  const rohan = await prisma.user.create({
    data: {
      name: "Rohan Verma",
      email: "rohan.verma@labsync.edu",
      passwordHash: studentPasswordHash,
      role: "STUDENT",
      rollNumber: "EC2026-108",
      department: "Electronics & Telecommunication",
    },
  });

  const componentSeeds = [
    {
      name: "DHT11 Temperature & Humidity Sensor",
      sku: "SENS-DHT11",
      category: "Sensors",
      voltageRange: "3.3V-5V",
      interfaceType: "Digital",
      compatibilityNotes: "Basic +/-2C accuracy; drop-in pin compatible with DHT22.",
      totalStock: 6,
      damagedStock: 0,
      location: "Rack B2 - Tray 01",
      description: "Entry-level digital temperature and relative humidity module.",
    },
    {
      name: "DHT22 Precision Temp/Humidity Sensor",
      sku: "SENS-DHT22",
      category: "Sensors",
      voltageRange: "3.3V-5V",
      interfaceType: "Digital",
      compatibilityNotes: "Direct upgrade for DHT11 (+/-0.5C accuracy); update library type to DHT22.",
      totalStock: 8,
      damagedStock: 0,
      location: "Rack B2 - Tray 02",
      description: "High-accuracy digital temperature and humidity sensor module.",
    },
    {
      name: "BME280 Environmental Sensor",
      sku: "SENS-BME280",
      category: "Sensors",
      voltageRange: "3.3V",
      interfaceType: "I2C/SPI",
      compatibilityNotes: "3.3V logic only — use a bidirectional level shifter with 5V boards.",
      totalStock: 5,
      damagedStock: 0,
      location: "Rack B2 - Tray 04",
      description: "Precision temperature, humidity, and barometric pressure sensor.",
    },
    {
      name: "ESP32-WROOM-32 DevKit",
      sku: "MCU-ESP32-W32",
      category: "Microcontrollers",
      voltageRange: "3.3V",
      interfaceType: "GPIO/WiFi/BLE",
      compatibilityNotes: "3.3V GPIO tolerant only; USB-C/Micro-USB 5V power input.",
      totalStock: 10,
      damagedStock: 0,
      location: "Rack A1 - Bin 03",
      description: "Dual-core 240MHz Wi-Fi + Bluetooth microcontroller development board.",
    },
    {
      name: "Arduino Uno R3",
      sku: "MCU-UNO-R3",
      category: "Microcontrollers",
      voltageRange: "5V",
      interfaceType: "Digital",
      compatibilityNotes: "5V native GPIO logic; use level shifters for 3.3V I2C sensors.",
      totalStock: 14,
      damagedStock: 1,
      location: "Rack A1 - Bin 01",
      description: "ATmega328P microcontroller board for embedded prototyping and lab exams.",
    },
    {
      name: "Raspberry Pi Pico W",
      sku: "MCU-PICOW",
      category: "Microcontrollers",
      voltageRange: "3.3V",
      interfaceType: "GPIO/WiFi/BLE",
      compatibilityNotes: "3.3V logic only; supports MicroPython and C/C++ SDK.",
      totalStock: 9,
      damagedStock: 0,
      location: "Rack A1 - Bin 04",
      description: "RP2040 dual-core ARM Cortex-M0+ board with onboard 2.4GHz Wi-Fi.",
    },
    {
      name: "STM32 Nucleo-F401RE",
      sku: "MCU-STM32-F401",
      category: "Microcontrollers",
      voltageRange: "3.3V",
      interfaceType: "I2C/SPI",
      compatibilityNotes: "3.3V core with mostly 5V-tolerant digital pins; Arduino header compatible.",
      totalStock: 6,
      damagedStock: 0,
      location: "Rack A2 - Bin 02",
      description: "ARM Cortex-M4 STM32 development board with integrated ST-LINK debugger.",
    },
    {
      name: "HC-SR04 Ultrasonic Distance Sensor",
      sku: "SENS-HCSR04",
      category: "Sensors",
      voltageRange: "5V",
      interfaceType: "Digital",
      compatibilityNotes: "5V echo pulse — use a voltage divider on ECHO when wiring to 3.3V MCUs.",
      totalStock: 12,
      damagedStock: 0,
      location: "Rack B1 - Tray 03",
      description: "2cm–400cm ultrasonic rangefinder for robotics and obstacle avoidance.",
    },
    {
      name: "MPU6050 6-Axis IMU Accelerometer/Gyro",
      sku: "SENS-MPU6050",
      category: "Sensors",
      voltageRange: "3.3V-5V",
      interfaceType: "I2C",
      compatibilityNotes: "Onboard LDO supports 3.3V-5V VCC; I2C lines pull up to 3.3V.",
      totalStock: 7,
      damagedStock: 0,
      location: "Rack B3 - Tray 01",
      description: "3-axis gyroscope and 3-axis accelerometer MEMS sensor on GY-521 breakout.",
    },
    {
      name: "INA219 High-Side Current Sensor",
      sku: "SENS-INA219",
      category: "Sensors",
      voltageRange: "3.3V-5V",
      interfaceType: "I2C",
      compatibilityNotes: "Measures up to 26V bus voltage and +/-3.2A over I2C.",
      totalStock: 5,
      damagedStock: 0,
      location: "Rack B3 - Tray 04",
      description: "Bidirectional DC current and power monitor breakout.",
    },
    {
      name: '0.96" OLED Display SSD1306 (I2C)',
      sku: "DISP-OLED-128X64",
      category: "Displays",
      voltageRange: "3.3V-5V",
      interfaceType: "I2C",
      compatibilityNotes: "Default I2C address 0x3C; works directly on 3.3V and 5V MCUs.",
      totalStock: 10,
      damagedStock: 0,
      location: "Rack C1 - Tray 02",
      description: "128x64 monochrome crisp OLED graphic display module.",
    },
    {
      name: "SG90 Micro Servo Motor (9g)",
      sku: "ACT-SG90",
      category: "Actuators & Drivers",
      voltageRange: "5V",
      interfaceType: "PWM",
      compatibilityNotes: "Power from external 5V rail for multi-servo setups to prevent MCU brownouts.",
      totalStock: 15,
      damagedStock: 1,
      location: "Rack D1 - Bin 01",
      description: "180-degree micro servo actuator with horn kit.",
    },
    {
      name: "L298N Dual H-Bridge Motor Driver",
      sku: "ACT-L298N",
      category: "Actuators & Drivers",
      voltageRange: "5V-12V",
      interfaceType: "PWM",
      compatibilityNotes: "Accepts 3.3V or 5V PWM logic inputs; ~2V voltage drop across driver.",
      totalStock: 8,
      damagedStock: 0,
      location: "Rack D1 - Bin 04",
      description: "Dual DC motor / bipolar stepper driver module up to 2A per channel.",
    },
    {
      name: "Fluke 115 Digital Multimeter",
      sku: "TEST-FLUKE115",
      category: "Test & Measurement",
      voltageRange: "9V Battery",
      interfaceType: "Probe",
      compatibilityNotes: "Includes CAT III 600V test leads; verify fuse continuity before return.",
      totalStock: 6,
      damagedStock: 0,
      location: "Cabinet E1 - Shelf 01",
      description: "True-RMS digital multimeter for lab troubleshooting and validation.",
    },
    {
      name: "4-Channel Bidirectional Logic Level Shifter",
      sku: "PWR-LVLSHIFT-4CH",
      category: "Power & Prototyping",
      voltageRange: "3.3V-5V",
      interfaceType: "Passive",
      compatibilityNotes: "Required when interfacing 3.3V I2C/SPI sensors (e.g., BME280) with 5V Uno.",
      totalStock: 14,
      damagedStock: 0,
      location: "Rack C2 - Tray 05",
      description: "BSS138-based 4-channel bidirectional 3.3V <-> 5V logic converter.",
    },
    {
      name: "830-Point Breadboard + Jumper Wire Kit",
      sku: "PROTO-BB830",
      category: "Power & Prototyping",
      voltageRange: "Passive",
      interfaceType: "Passive",
      compatibilityNotes: "Includes 65 M-M and 40 M-F jumper wires.",
      totalStock: 20,
      damagedStock: 0,
      location: "Rack C2 - Bin 01",
      description: "Solderless prototyping breadboard with power rails and jumper bundle.",
    },
    {
      name: "5V/3.3V Breadboard Power Supply Module",
      sku: "PWR-MB102",
      category: "Power & Prototyping",
      voltageRange: "3.3V-5V",
      interfaceType: "Passive",
      compatibilityNotes: "Accepts 6.5V-12V DC barrel or USB; independent 3.3V/5V rail jumpers.",
      totalStock: 10,
      damagedStock: 0,
      location: "Rack C2 - Bin 03",
      description: "Dual-rail regulated breadboard power supply module.",
    },
    {
      name: "RC522 13.56MHz RFID Reader Kit",
      sku: "RF-RC522",
      category: "RF & Modules",
      voltageRange: "3.3V",
      interfaceType: "SPI",
      compatibilityNotes: "Strictly 3.3V power & SPI logic — never connect directly to 5V VCC.",
      totalStock: 7,
      damagedStock: 0,
      location: "Rack B4 - Tray 02",
      description: "MFRC522 contactless RFID card reader/writer with key fob and IC card.",
    },
  ];

  const createdComponents: Record<string, { id: string; totalStock: number; damagedStock: number }> =
    {};

  for (const item of componentSeeds) {
    const comp = await prisma.component.create({ data: item });
    createdComponents[item.sku] = comp;
  }

  const today = toUtcDay(new Date());

  // 1. Aarav Sharma (Demo Student): 1 clean RETURNED_GOOD history item -> 0 active loans, 0 flags -> Eligible for No-Dues!
  const returnedUno = await prisma.borrowRequest.create({
    data: {
      studentId: aarav.id,
      componentId: createdComponents["MCU-UNO-R3"].id,
      quantity: 1,
      purposeCategory: PurposeCategory.COURSE_LAB_EXAM,
      purposeDetail: "Embedded Systems Lab Mid-Sem Practical Exam",
      neededFrom: addUtcDays(today, -10),
      returnDate: addUtcDays(today, -5),
      status: RequestStatus.RETURNED_GOOD,
      priorityScore: 70,
      priorityReason: "Course Lab Exam (+45), urgent deadline (+25)",
      approvedAt: addUtcDays(today, -10),
      issuedAt: addUtcDays(today, -10),
      returnedAt: addUtcDays(today, -5),
    },
  });

  const aaravRefId = generateNoDuesReferenceId(aarav.id, aarav.rollNumber);
  await prisma.noDuesCertificate.create({
    data: {
      studentId: aarav.id,
      referenceId: aaravRefId,
      isValid: true,
    },
  });

  // 2. DHT11 fully issued (6 of 6) for next 4 days -> 0 available today! Triggers DHT22 & BME280 substitutions.
  await prisma.borrowRequest.create({
    data: {
      studentId: rohan.id,
      componentId: createdComponents["SENS-DHT11"].id,
      quantity: 3,
      purposeCategory: PurposeCategory.CAPSTONE_PROJECT,
      purposeDetail: "Smart Greenhouse Telemetry Node Batch A",
      neededFrom: addUtcDays(today, -2),
      returnDate: addUtcDays(today, 4),
      status: RequestStatus.ISSUED,
      priorityScore: 60,
      priorityReason: "Capstone Project (+35), urgent deadline (+25)",
      approvedAt: addUtcDays(today, -2),
      issuedAt: addUtcDays(today, -2),
    },
  });

  await prisma.borrowRequest.create({
    data: {
      studentId: priya.id,
      componentId: createdComponents["SENS-DHT11"].id,
      quantity: 3,
      purposeCategory: PurposeCategory.FINAL_YEAR_PROJECT,
      purposeDetail: "Cold-Chain Vaccine Monitor Array",
      neededFrom: addUtcDays(today, -1),
      returnDate: addUtcDays(today, 5),
      status: RequestStatus.ISSUED,
      priorityScore: 75,
      priorityReason: "Final Year Project (+50), urgent deadline (+25)",
      approvedAt: addUtcDays(today, -1),
      issuedAt: addUtcDays(today, -1),
    },
  });

  // Also 2 DHT22 and 1 BME280 active loans so counts match implementation plan (DHT22: 6/8 free, BME280: 4/5 free)
  await prisma.borrowRequest.create({
    data: {
      studentId: rohan.id,
      componentId: createdComponents["SENS-DHT22"].id,
      quantity: 2,
      purposeCategory: PurposeCategory.RESEARCH,
      purposeDetail: "Ambient Chamber Calibration Study",
      neededFrom: today,
      returnDate: addUtcDays(today, 6),
      status: RequestStatus.APPROVED,
      priorityScore: 50,
      priorityReason: "Faculty/Student Research (+25), urgent deadline (+25)",
      approvedAt: today,
    },
  });

  await prisma.borrowRequest.create({
    data: {
      studentId: priya.id,
      componentId: createdComponents["SENS-BME280"].id,
      quantity: 1,
      purposeCategory: PurposeCategory.FINAL_YEAR_PROJECT,
      purposeDetail: "Altitude & Pressure Logger Calibration",
      neededFrom: today,
      returnDate: addUtcDays(today, 5),
      status: RequestStatus.ISSUED,
      priorityScore: 75,
      priorityReason: "Final Year Project (+50), urgent deadline (+25)",
      approvedAt: today,
      issuedAt: today,
    },
  });

  // 3. ESP32-WROOM-32 low-stock contention scenario (totalStock: 10, 7 ISSUED, leaving 3 -> 2 PENDING competing requests!)
  await prisma.borrowRequest.create({
    data: {
      studentId: rohan.id,
      componentId: createdComponents["MCU-ESP32-W32"].id,
      quantity: 7,
      purposeCategory: PurposeCategory.COURSE_LAB_EXAM,
      purposeDetail: "IoT Embedded Practical Batch B",
      neededFrom: addUtcDays(today, -1),
      returnDate: addUtcDays(today, 6),
      status: RequestStatus.ISSUED,
      priorityScore: 70,
      priorityReason: "Course Lab Exam (+45), urgent deadline (+25)",
      approvedAt: addUtcDays(today, -1),
      issuedAt: addUtcDays(today, -1),
    },
  });

  const hobbyEspPriority = calculatePriorityScore({
    purposeCategory: "HOBBY_CLUB",
    neededFrom: addUtcDays(today, 1),
    requestedQty: 1,
    availableBeforeRequest: 3,
    usableStock: 10,
    referenceToday: today,
  });

  await prisma.borrowRequest.create({
    data: {
      studentId: rohan.id,
      componentId: createdComponents["MCU-ESP32-W32"].id,
      quantity: 1,
      purposeCategory: PurposeCategory.HOBBY_CLUB,
      purposeDetail: "Robotics Club RC Telemetry Weekend Prototype",
      neededFrom: addUtcDays(today, 1),
      returnDate: addUtcDays(today, 7),
      status: RequestStatus.PENDING,
      priorityScore: hobbyEspPriority.priorityScore,
      priorityReason: hobbyEspPriority.priorityReason,
    },
  });

  const fypEspPriority = calculatePriorityScore({
    purposeCategory: "FINAL_YEAR_PROJECT",
    neededFrom: addUtcDays(today, 1),
    requestedQty: 2,
    availableBeforeRequest: 2,
    usableStock: 10,
    competingLowPriorityCount: 1,
    referenceToday: today,
  });

  await prisma.borrowRequest.create({
    data: {
      studentId: priya.id,
      componentId: createdComponents["MCU-ESP32-W32"].id,
      quantity: 2,
      purposeCategory: PurposeCategory.FINAL_YEAR_PROJECT,
      purposeDetail: "Autonomous Campus Mesh Sensor Node (Final Year Thesis)",
      neededFrom: addUtcDays(today, 1),
      returnDate: addUtcDays(today, 10),
      status: RequestStatus.PENDING,
      priorityScore: fypEspPriority.priorityScore,
      priorityReason: fypEspPriority.priorityReason,
    },
  });

  // 4. Overdue Fluke 115 Multimeter held by Priya (blocks future availability until returned)
  await prisma.borrowRequest.create({
    data: {
      studentId: priya.id,
      componentId: createdComponents["TEST-FLUKE115"].id,
      quantity: 1,
      purposeCategory: PurposeCategory.FINAL_YEAR_PROJECT,
      purposeDetail: "Power Supply Ripple Characterization",
      neededFrom: addUtcDays(today, -8),
      returnDate: addUtcDays(today, -2),
      status: RequestStatus.ISSUED,
      priorityScore: 75,
      priorityReason: "Final Year Project (+50), urgent deadline (+25)",
      approvedAt: addUtcDays(today, -8),
      issuedAt: addUtcDays(today, -8),
    },
  });

  // 5. Unresolved DamageFlag hold on Priya for SG90 Servo
  const damagedServoReq = await prisma.borrowRequest.create({
    data: {
      studentId: priya.id,
      componentId: createdComponents["ACT-SG90"].id,
      quantity: 1,
      purposeCategory: PurposeCategory.CAPSTONE_PROJECT,
      purposeDetail: "Pan-Tilt Camera Gimbal Mechanism",
      neededFrom: addUtcDays(today, -12),
      returnDate: addUtcDays(today, -6),
      status: RequestStatus.RETURNED_DAMAGED,
      priorityScore: 60,
      priorityReason: "Capstone Project (+35), urgent deadline (+25)",
      approvedAt: addUtcDays(today, -12),
      issuedAt: addUtcDays(today, -12),
      returnedAt: addUtcDays(today, -6),
    },
  });

  await prisma.damageFlag.create({
    data: {
      studentId: priya.id,
      requestId: damagedServoReq.id,
      componentId: createdComponents["ACT-SG90"].id,
      quantityDamaged: 1,
      severity: "MAJOR_DAMAGE",
      notes: "Stripped internal nylon gear teeth due to mechanical stall.",
      status: "UNRESOLVED",
    },
  });

  // Seed AuditLog baseline entry
  await prisma.auditLog.create({
    data: {
      actorId: admin.id,
      action: "SEED_INITIALIZED",
      entityType: "System",
      entityId: returnedUno.id,
      metadata: JSON.stringify({
        components: componentSeeds.length,
        demoStudent: aarav.email,
        demoAdmin: admin.email,
      }),
    },
  });

  console.log(`Seeded ${componentSeeds.length} components and 4 demo users.`);
  console.log(`Demo Student Reference ID: ${aaravRefId}`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
