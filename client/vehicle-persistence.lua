-- On by default on our server, with positions (needs qbx_vehicles 1.5.0 and qbx_vehiclekeys 1.1.0); a setr in server.cfg still wins.
local enable = GetConvar('qbx:enableVehiclePersistence', 'true') == 'true'
local full = GetConvar('qbx:vehiclePersistenceType', 'full') == 'full'

if not enable then return end

local deformation = require 'modules.deformation'
local tyres = require 'modules.tyres'

local cachedProps
local netId
local vehicle
local seat
local drives = 0

local zones = {}
local watchedKeys = {
    'bodyHealth',
    'engineHealth',
    'tankHealth',
    'fuelLevel',
    'oilLevel',
    'dirtLevel',
    'windows',
    'doors',
    'tyres',
    'deformation',
}

---Calculates the difference in values of two tables for the watched keys.
---If the second table does not have a value that the first table has, it will be marked 'deleted'.
---Without a first table, every key counts as changed.
---@param tbl1? table
---@param tbl2 table
---@return table diff
---@return boolean hasChanged if diff table is not empty
local function calculateDiff(tbl1, tbl2)
    local diff = {}
    local hasChanged = false

    for i = 1, #watchedKeys do
        local key = watchedKeys[i]
        local val1 = tbl1?[key]
        local val2 = tbl2[key]

        local bothTables = type(val1) == "table" and type(val2) == "table"
        local equal = tbl1 and ((bothTables and lib.table.matches(val1, val2)) or (val1 == val2))

        if not equal then
            diff[key] = val2 == nil and 'deleted' or val2
            hasChanged = true
        end
    end

    return diff, hasChanged
end

---Sends the position and the props that changed since `previous`.
---@param veh number
---@param nid number
---@param previous? table props sent last time, nil to send them all
---@return table? props the props now known by the server
local function sendPropsDiff(veh, nid, previous)
    if not Entity(veh).state.persisted then return previous end

    if full then TriggerServerEvent('qbx_core:server:vehiclePositionChanged', nid) end

    local newProps = lib.getVehicleProperties(veh)
    if not newProps then return previous end
    newProps.tyres = tyres.get(veh) -- ox_lib mixes tyre and wheel numbers (modules/tyres.lua)
    -- ox_lib leaves the dented panels out: without them a respawned vehicle came back with a smooth body
    local dents = deformation.get(veh)
    newProps.deformation = #dents > 0 and dents or nil

    local diff, hasChanged = calculateDiff(previous, newProps)
    if hasChanged then TriggerServerEvent('qbx_core:server:vehiclePropsChanged', nid, diff) end
    return newProps
end

local settleTimeout <const> = 30000

---The driver can leave a vehicle that still moves: thrown out in a crash, jumping out, or
---getting out on a slope. The position sent on leaving the seat was then where the vehicle hit,
---not where it stopped, and it came back there after a restart. Once it has stopped, the position
---and the damage it took meanwhile are sent again, unless someone drives it by then.
---@param veh number
---@param nid number
---@param previous? table
local function reportWhenStopped(veh, nid, previous)
    CreateThread(function()
        local deadline = GetGameTimer() + settleTimeout
        repeat
            Wait(500)
            if not DoesEntityExist(veh) or GetPedInVehicleSeat(veh, -1) ~= 0 then return end
        until GetEntitySpeed(veh) < 0.2 or GetGameTimer() > deadline

        Wait(500) -- let the last bounce settle
        if DoesEntityExist(veh) and GetPedInVehicleSeat(veh, -1) == 0 then
            sendPropsDiff(veh, nid, previous)
        end
    end)
end

---@param vehicles table
local function createVehicleZones(vehicles)
    for id, coords in pairs(vehicles) do
        if not zones[id] then
            zones[id] = lib.points.new({
                distance = 75.0,
                coords = coords,
                onEnter = function()
                    TriggerServerEvent('qbx_core:server:spawnVehicle', id, coords)
                end
            })
        end
    end
end

lib.onCache('seat', function(newSeat)
    if newSeat == -1 then
        seat = -1
        vehicle = cache.vehicle
        netId = NetworkGetNetworkIdFromEntity(vehicle)
        cachedProps = nil
        drives += 1
        local drive = drives
        CreateThread(function()
            Wait(1000) -- fuel scripts set the level just after getting in
            while seat == -1 and drive == drives do
                cachedProps = sendPropsDiff(vehicle, netId, cachedProps)
                Wait(10000)
            end
        end)
    elseif seat == -1 then
        seat = nil
        cachedProps = sendPropsDiff(vehicle, netId, cachedProps)
        reportWhenStopped(vehicle, netId, cachedProps)
        vehicle = nil
        netId = nil
    end
end)

if not full then return end

AddEventHandler('QBCore:Client:OnPlayerLoaded', function()
    local vehicles = lib.callback.await('qbx_core:server:getVehiclesToSpawn', 2500)
    if not vehicles then return end

    createVehicleZones(vehicles)
end)

RegisterNetEvent('qbx_core:client:removeVehZone', function(id)
    if not zones[id] then return end

    zones[id]:remove()
    zones[id] = nil
end)