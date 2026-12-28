---Body deformation (dented panels) of a vehicle. GTA does not give it as one value and
---lib.getVehicleProperties leaves it out, so a respawned vehicle used to come back with a smooth
---body while its engine stayed damaged. It is read as dents at points of a grid over the model
---and put back by hitting the vehicle at those points until each dent is as deep as before.
---Client only: the deformation exists on the clients, not on the server.
---
---The depth GTA measures after such hits is about 2 to 3 times the depth it measured after the
---crash, for a body that looks the same. Read again and stored, it would be put back deeper at the
---next restart, and each restart would crumple the vehicle more. So the vehicle remembers (state
---bag `qbxDents`) the dents it was given and what was measured right after: read again, a point
---that did not change keeps the dent it was given, a point dented further adds the new depth, and
---a point now shallower (repaired) is read as it is.
local deformation = {}

local gridStep <const> = 0.4 -- metres between sampled points
local minDent <const> = 0.02 -- shallower dents are ignored (noise)
local tolerance <const> = 0.01 -- a dent put back within 1 cm of its depth is done
local unchanged <const> = 0.03 -- a point measured within 3 cm of the last time has not changed
local maxPoints <const> = 256 -- kept in sync with the server's validation
local maxPasses <const> = 40
local stateKey <const> = 'qbxDents'

---@param value number
---@return number
local function round(value)
    return math.floor(value * 100 + 0.5) / 100
end

---@param x number
---@param y number
---@param z number
---@return string
local function pointKey(x, y, z)
    return ('%.2f,%.2f,%.2f'):format(x, y, z)
end

---Depth of every dented point of the grid, by point.
---@param vehicle number
---@return table<string, { x: number, y: number, z: number, depth: number }>
local function measure(vehicle)
    local min, max = GetModelDimensions(GetEntityModel(vehicle))
    local points = {}

    for x = min.x, max.x + 0.001, gridStep do
        for y = min.y, max.y + 0.001, gridStep do
            for z = min.z, max.z + 0.001, gridStep do
                local depth = #GetVehicleDeformationAtPos(vehicle, x, y, z)
                if depth >= minDent then
                    local rx, ry, rz = round(x), round(y), round(z)
                    points[pointKey(rx, ry, rz)] = { x = rx, y = ry, z = rz, depth = round(depth) }
                end
            end
        end
    end

    return points
end

---@param points table<string, { x: number, y: number, z: number, depth: number }>
---@return number[][] dents deepest first, at most maxPoints
local function toDents(points)
    local dents = {}
    for _, p in pairs(points) do
        if p.depth >= minDent then dents[#dents + 1] = { p.x, p.y, p.z, round(p.depth) } end
    end
    table.sort(dents, function(a, b) return a[4] > b[4] end)
    for i = #dents, maxPoints + 1, -1 do dents[i] = nil end
    return dents
end

---@param vehicle number
---@return number[][] dents { x, y, z, depth } offsets from the vehicle's centre, deepest first
function deformation.get(vehicle)
    local now = measure(vehicle)
    local memory = Entity(vehicle).state[stateKey]
    if memory and not next(now) then -- repaired: the dents it was given are gone
        Entity(vehicle).state:set(stateKey, nil, true)
        return {}
    end
    if type(memory) ~= 'table' or type(memory.given) ~= 'table' or type(memory.measured) ~= 'table' then
        return toDents(now)
    end

    local points = {}
    for _, dent in ipairs(memory.given) do
        points[pointKey(dent[1], dent[2], dent[3])] = { x = dent[1], y = dent[2], z = dent[3], depth = dent[4] }
    end

    local keys = {}
    for key in pairs(now) do keys[key] = true end
    for key in pairs(memory.measured) do keys[key] = true end
    for key in pairs(points) do keys[key] = true end

    for key in pairs(keys) do
        local current = now[key] and now[key].depth or 0
        local before = memory.measured[key] or 0
        if current > before + unchanged then -- dented further since: the new depth adds up
            local p, given = now[key], points[key]
            points[key] = { x = p.x, y = p.y, z = p.z, depth = (given and given.depth or 0) + current - before }
        elseif current < before - unchanged then -- repaired
            points[key] = now[key]
        end
    end

    return toDents(points)
end

---How hard a hit has to be to make a dent of 1 m, by how easily the model deforms.
---@param vehicle number
---@return number
local function getDamageScale(vehicle)
    local mult = GetVehicleHandlingFloat(vehicle, 'CHandlingData', 'fDeformationDamageMult')
    if mult <= 0.55 then return 1000.0 end
    if mult <= 0.65 then return 400.0 end
    if mult <= 0.75 then return 200.0 end
    return 100.0
end

---Dents the vehicle as it was. Hitting it also lowers its health and can break windows,
---so those are put back as they were before.
---@param vehicle number
---@param dents number[][]
---@param brokenWindows? number[] windows that are meant to be broken
function deformation.apply(vehicle, dents, brokenWindows)
    if type(dents) ~= 'table' or #dents == 0 then return end

    local body, engine, tank = GetVehicleBodyHealth(vehicle), GetVehicleEngineHealth(vehicle), GetVehiclePetrolTankHealth(vehicle)
    local intact = {}
    for i = 0, 7 do intact[i] = IsVehicleWindowIntact(vehicle, i) end
    for _, i in ipairs(brokenWindows or {}) do intact[i] = false end

    local scale = getDamageScale(vehicle)
    for _ = 1, maxPasses do
        if not DoesEntityExist(vehicle) then return end
        local done = true
        for i = 1, #dents do
            local dent = dents[i]
            local missing = dent[4] - #GetVehicleDeformationAtPos(vehicle, dent[1], dent[2], dent[3])
            if missing > tolerance then
                SetVehicleDamage(vehicle, dent[1], dent[2], dent[3], missing * scale, 1000.0, true)
                done = false
            end
        end
        if done then break end
        Wait(0)
    end

    SetVehicleBodyHealth(vehicle, body)
    SetVehicleEngineHealth(vehicle, engine)
    SetVehiclePetrolTankHealth(vehicle, tank)
    for i = 0, 7 do
        if intact[i] and not IsVehicleWindowIntact(vehicle, i) then FixVehicleWindow(vehicle, i) end
    end

    local measured = {}
    for key, p in pairs(measure(vehicle)) do measured[key] = p.depth end
    Entity(vehicle).state:set(stateKey, { given = dents, measured = measured }, true)
end

return deformation
