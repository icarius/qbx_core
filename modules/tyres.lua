---Burst tyres and torn off wheels of a vehicle, for its stored props.
---GTA numbers them two ways: IsVehicleTyreBurst takes a tyre index (rear tyres of a car are 4 and
---5), IsVehicleWheelBrokenOff a wheel index (the same rear wheels are 2 and 3).
---lib.getVehicleProperties asks both with the tyre index: it marked a rear tyre as torn off when
---the front wheel of that index was, and tyre 6, which a car does not have, as torn off too. The
---vehicle then came back after a restart without wheels it still had.
---Client only.
local tyres = {}

---Tyre indexes in wheel order, with the bone of each wheel.
local tyreBones <const> = {
    { 0, 'wheel_lf' }, { 1, 'wheel_rf' },
    { 2, 'wheel_lm1' }, { 3, 'wheel_rm1' },
    { 4, 'wheel_lr' }, { 5, 'wheel_rr' },
}

---@param vehicle number
---@return table<integer, 1 | 2 | 3>? states by tyre index: 1 burst, 2 down to the rim, 3 wheel torn off; nil when all are fine
function tyres.get(vehicle)
    local states
    local wheel = -1
    for _, tyre in ipairs(tyreBones) do
        local index, bone = tyre[1], tyre[2]
        if GetEntityBoneIndexByName(vehicle, bone) ~= -1 then
            wheel += 1
            local state
            if IsVehicleWheelBrokenOff(vehicle, wheel) then
                state = 3
            elseif IsVehicleTyreBurst(vehicle, index, false) then
                state = IsVehicleTyreBurst(vehicle, index, true) and 2 or 1
            end
            if state then
                states = states or {}
                states[index] = state
            end
        end
    end
    return states
end

---Tears off the wheels stored as torn off (3), by their wheel index. Returns the states without
---them, for lib.setVehicleProperties, which would tear off the wheel numbered like the tyre.
---@param vehicle number
---@param states? table<integer | string, integer>
---@return table<integer | string, integer>? others
function tyres.breakOff(vehicle, states)
    if type(states) ~= 'table' then return states end
    local others = {}
    local wheel = -1
    local wheels = {}
    for _, tyre in ipairs(tyreBones) do
        if GetEntityBoneIndexByName(vehicle, tyre[2]) ~= -1 then
            wheel += 1
            wheels[tyre[1]] = wheel
        end
    end
    for index, state in pairs(states) do
        local tyre = tonumber(index)
        if state == 3 then
            if tyre and wheels[tyre] then BreakOffVehicleWheel(vehicle, wheels[tyre], false, true, true, false) end
        else
            others[index] = state
        end
    end
    return others
end

return tyres
