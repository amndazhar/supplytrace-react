import { COURIER_TRAFFIC_CYCLE, sampleCourierRoute } from "./courierTraffic";
import { sampleLoadingCycle } from "./yardOperations";
import { sampleBayOperation, sampleBayTruck, sampleTruckRoute, YARD_TRAFFIC_CYCLE } from "./yardTraffic";

export interface VehicleActivity {
  id: string;
  status: string;
  visible: boolean;
  route: string;
  nextStop: string;
  description: string;
  movingRoute: boolean;
}

export function getVehicleActivity(id: string, elapsed: number): VehicleActivity | null {
  if (id === "TRK-2127" || id === "TRK-2658") {
    const phase = id === "TRK-2127" ? 0 : 0.5;
    const pose = sampleBayTruck(elapsed, phase);
    const time = ((elapsed + phase * YARD_TRAFFIC_CYCLE) % YARD_TRAFFIC_CYCLE + YARD_TRAFFIC_CYCLE) % YARD_TRAFFIC_CYCLE;
    const status = !pose.visible ? "Off campus" : pose.parked
      ? (pose.loadingTime ?? 0) < 35 ? "Loading" : "Ready to depart"
      : pose.hasLoad ? "Departing" : time >= 172 ? "Reversing to bay" : "Arriving";
    return { id, status, visible: pose.visible, route: !pose.visible ? "Off campus" : pose.parked ? "Bay 5 · Loading area" : pose.hasLoad ? "Outbound lane" : time >= 172 ? "Bay 5 · Reverse approach" : "Inbound lane", nextStop: pose.hasLoad && !pose.parked ? "Campus exit" : "Bay 5 · Dispatch", movingRoute: true,
      description: "Enter through the inbound lane, reverse into Bay 5 for rear loading, then leave through the outbound lane." };
  }
  if (id === "TRK-3118") {
    const pose = sampleTruckRoute(elapsed);
    return { id, status: pose.visible ? "En route" : "Off campus", visible: pose.visible, route: "Campus road · Eastbound", nextStop: "Shenzhen", movingRoute: true,
      description: "Travels east along the external road, keeping the warehouse approach clear." };
  }
  if (id === "TRI-0105") {
    const pose = sampleCourierRoute(elapsed);
    const time = ((elapsed % COURIER_TRAFFIC_CYCLE) + COURIER_TRAFFIC_CYCLE) % COURIER_TRAFFIC_CYCLE;
    return { id, status: !pose.visible ? "Off campus" : pose.parked ? "Unloading" : time >= 65 ? "Departing" : "Arriving", visible: pose.visible, route: !pose.visible ? "Off campus" : pose.parked ? "Bay 1 · Receiving area" : time >= 65 ? "Courier exit lane" : "Courier approach", nextStop: time >= 65 ? "Campus exit" : "Bay 1 · Receiving", movingRoute: true,
      description: "Uses the courier approach, delivers parcels at receiving, then makes a forward turn to leave." };
  }
  if (id === "FL-03") {
    const bay = sampleBayOperation(elapsed);
    const pose = bay.loadingTime === null ? null : sampleLoadingCycle(bay.loadingTime);
    return { id, status: !pose || (bay.loadingTime ?? 0) >= 35 ? "Awaiting truck" : pose.carrying ? "Loading pallet" : pose.deposited ? "Returning" : "Picking up pallet", visible: true,
      route: "Pallet transfer corridor", nextStop: pose?.carrying ? `${bay.truckId} · Rear cargo bay` : "Dispatch staging", movingRoute: true,
      description: "Moves straight between the staging point and the truck's rear, lifting the pallet before the handoff." };
  }
  if (id === "TRI-0104") return { id, status: "Unloading", visible: true, route: "Bay 1 · Receiving", nextStop: "Receiving trolley", movingRoute: false,
    description: "Parked for courier parcel unloading. The receiving team transfers parcels to the warehouse." };
  if (id === "FL-08") return { id, status: "Standby", visible: true, route: "Receiving standby area", nextStop: "Awaiting assignment", movingRoute: false,
    description: "Parked beside inbound staging, ready for the next handling assignment." };
  return null;
}
